import { useId, useRef, useState, type JSX, type ReactNode } from "react";
import { ImagePlus, Plus } from "lucide-react";

import { CategoryIcon } from "@/components/CategoryIcon";
import { StatusDot } from "@/components/StatusDot";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/lib/app-context";
import { bookingPhase } from "@/lib/booking";
import type { CategoryColor, CategoryIcon as CategoryIconName, Item, ItemStatus } from "@/lib/booking";
import {
  CATEGORY_ICONS,
  fieldForItemError,
  isCategoryNameError,
  outOfServiceImpact,
  suggestCode,
  type ItemField,
} from "@/lib/catalogue";
import { CATEGORY_COLORS, solidColorClasses } from "@/lib/colors";
import { formatSlot } from "@/lib/format";
import { resizePhoto } from "@/lib/photo-resize";
import { useNow } from "@/lib/use-now";
import { addCategory, addItem, updateItem } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * What the item dialog opens with: an item to edit, or nothing (adding),
 * optionally with the category to add into.
 */
export type ItemDialogTarget = { itemId?: string; categoryId?: string };

/** Add or edit an item. Open while `target` is not null. */
export function ItemDialog(props: { target: ItemDialogTarget | null; onClose(): void }): JSX.Element {
  const { target, onClose } = props;

  // As in BookingDialog: keep the last target while closing, fresh form per open.
  const [shown, setShown] = useState<{ target: ItemDialogTarget; key: number } | null>(null);
  if (target !== null && target !== shown?.target) {
    setShown({ target, key: (shown?.key ?? 0) + 1 });
  }

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto sm:max-w-lg">
        {shown && <ItemForm key={shown.key} target={shown.target} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

const NEW_CATEGORY = "__new__";

const STATUS_OPTIONS: { value: ItemStatus; label: string }[] = [
  { value: "active", label: "In service" },
  { value: "out_of_service", label: "Out of service" },
];

const ICON_LABELS: Record<CategoryIconName, string> = {
  car: "Car",
  projector: "Projector",
  satellite: "Satellite dish",
  box: "Box",
  laptop: "Laptop",
  camera: "Camera",
  wrench: "Tools",
};

const COLOR_LABELS: Record<CategoryColor, string> = {
  blue: "Blue",
  violet: "Violet",
  orange: "Orange",
  pink: "Pink",
  green: "Green",
};

function ItemForm(props: { target: ItemDialogTarget; onDone(): void }) {
  const { target, onDone } = props;
  const { state, currentUser, apply } = useApp();
  const baseId = useId();
  const ids = {
    name: `${baseId}-name`,
    code: `${baseId}-code`,
    category: `${baseId}-category`,
    newName: `${baseId}-new-category`,
    description: `${baseId}-description`,
    location: `${baseId}-location`,
    photo: `${baseId}-photo`,
    status: `${baseId}-status`,
  };

  const existing: Item | undefined = target.itemId
    ? state.items.find((i) => i.id === target.itemId)
    : undefined;
  const editing = target.itemId !== undefined;

  const [initial] = useState(() => {
    const categoryId =
      existing?.categoryId ?? target.categoryId ?? state.categories[0]?.id ?? NEW_CATEGORY;
    const category = state.categories.find((c) => c.id === categoryId);
    return {
      categoryId,
      code: existing?.code ?? suggestCode(category?.name ?? "", category?.id ?? null, state.items),
    };
  });

  const [name, setName] = useState(existing?.name ?? "");
  const [code, setCode] = useState(initial.code);
  // Once the admin types a code, stop replacing it with suggestions.
  const [codeTouched, setCodeTouched] = useState(editing);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<CategoryIconName>("box");
  const [newColor, setNewColor] = useState<CategoryColor>("green");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [location, setLocation] = useState(existing?.location ?? "");
  const [photo, setPhoto] = useState<string | undefined>(existing?.photo);
  const [status, setStatus] = useState<ItemStatus>(existing?.status ?? "active");
  const now = useNow();

  // An item that is out with someone can't go out of service until it is back.
  const live = existing ? state.bookings.filter((b) => b.itemId === existing.id) : [];
  const outBooking = live.find((b) => bookingPhase(b, now) === "active");
  const lockedOut = existing?.status === "active" && outBooking !== undefined;
  let statusHint: string | undefined;
  if (lockedOut) {
    const who = state.users.find((u) => u.id === outBooking.userId)?.name ?? "someone";
    statusHint = `Out with ${who} until ${formatSlot(outBooking.end)}. It can go out of service once it's back.`;
  } else if (status === "out_of_service" && existing?.status === "active") {
    const upcoming = live.filter((b) => bookingPhase(b, now) === "upcoming").length;
    statusHint = `Nobody can book it until it's back in service. ${outOfServiceImpact({ active: 0, upcoming })}`;
  }
  // True while a chosen file is being resized; Save waits for it.
  const [photoBusy, setPhotoBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ItemField, string>>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const photoButtonRef = useRef<HTMLButtonElement>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLButtonElement>(null);
  const newNameRef = useRef<HTMLInputElement>(null);

  const creatingCategory = categoryId === NEW_CATEGORY;
  const selectedCategory = state.categories.find((c) => c.id === categoryId);

  function suggestFor(nextCategoryId: string, nextNewName: string) {
    if (codeTouched) return;
    if (nextCategoryId === NEW_CATEGORY) {
      // Wait for a name to take the letter from.
      setCode(nextNewName.trim() ? suggestCode(nextNewName, null, state.items) : "");
    } else {
      const category = state.categories.find((c) => c.id === nextCategoryId);
      setCode(suggestCode(category?.name ?? "", nextCategoryId, state.items));
    }
  }

  function showErrors(next: Partial<Record<ItemField, string>>) {
    setErrors(next);
    if (next.name) nameRef.current?.focus();
    else if (next.category) (creatingCategory ? newNameRef : categoryRef).current?.focus();
    else if (next.code) codeRef.current?.focus();
    else if (next.photo) photoButtonRef.current?.focus();
  }

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setErrors((e) => ({ ...e, photo: undefined }));
    const result = await resizePhoto(file);
    setPhotoBusy(false);
    if (result.ok) setPhoto(result.dataUrl);
    else setErrors((e) => ({ ...e, photo: result.reason }));
  }

  function save() {
    if (photoBusy) return;
    // Check the item's own fields first, so a refused item never leaves a
    // half-made category behind.
    if (creatingCategory && (!name.trim() || !code.trim())) {
      showErrors({
        name: name.trim() ? undefined : "Enter a name.",
        code: code.trim() ? undefined : "Enter a code.",
      });
      return;
    }

    let finalCategoryId = categoryId;
    if (creatingCategory) {
      const created = addCategory({ name: newName, icon: newIcon, color: newColor }, currentUser.id);
      if (!created.ok) {
        if (isCategoryNameError(created.reason)) showErrors({ category: created.reason });
        else apply(created);
        return;
      }
      apply(created);
      finalCategoryId = created.value.id;
      // If the item is refused below, the category stays and is now chosen.
      setCategoryId(finalCategoryId);
    }

    const input = {
      name,
      code,
      categoryId: finalCategoryId,
      description: description.trim(),
      location: location.trim(),
      photo,
    };
    const result = existing
      ? updateItem(existing.id, { ...input, status }, currentUser.id)
      : addItem({ ...input, status: "active" }, currentUser.id);

    if (result.ok) {
      apply(result, existing ? `${result.value.name} updated` : `${result.value.name} added`);
      onDone();
      return;
    }
    const field = fieldForItemError(result.reason);
    if (field) showErrors({ [field]: result.reason });
    else apply(result);
  }

  const categoryOptions = [
    ...state.categories.map((c) => ({ value: c.id, label: c.name })),
    { value: NEW_CATEGORY, label: "New category" },
  ];

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>{editing ? "Edit item" : "Add an item"}</DialogTitle>
        <DialogDescription>
          {editing
            ? "Update its details. Existing bookings stay as they are."
            : "Give it a name and a short code people can find it by."}
        </DialogDescription>
      </DialogHeader>

      <form
        className="grid gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Field label="Name" htmlFor={ids.name} error={errors.name}>
          <Input
            ref={nameRef}
            id={ids.name}
            value={name}
            placeholder="e.g. Ford Ranger"
            autoComplete="off"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${ids.name}-error` : undefined}
            className="h-9"
            onChange={(event) => {
              setName(event.target.value);
              setErrors((e) => ({ ...e, name: undefined }));
            }}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <Field label="Category" labelId={ids.category} error={creatingCategory ? undefined : errors.category}>
            <Select
              items={categoryOptions}
              value={categoryId}
              onValueChange={(value) => {
                if (typeof value !== "string") return;
                setCategoryId(value);
                setErrors((e) => ({ ...e, category: undefined }));
                suggestFor(value, newName);
              }}
            >
              <SelectTrigger
                ref={categoryRef}
                aria-labelledby={ids.category}
                aria-invalid={!creatingCategory && errors.category ? true : undefined}
                aria-describedby={!creatingCategory && errors.category ? `${ids.category}-error` : undefined}
                className="h-9 w-full data-[size=default]:h-9"
              >
                {selectedCategory && <CategoryIcon category={selectedCategory} className="size-5 rounded" />}
                {creatingCategory && <Plus className="size-4 text-muted-foreground" aria-hidden="true" />}
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {state.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <CategoryIcon category={c} className="size-5 rounded" />
                    {c.name}
                  </SelectItem>
                ))}
                {state.categories.length > 0 && <SelectSeparator />}
                <SelectItem value={NEW_CATEGORY}>
                  <Plus className="size-4" aria-hidden="true" />
                  New category
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field
            label="Code"
            htmlFor={ids.code}
            error={errors.code}
            hint={editing ? undefined : "Suggested from the category"}
          >
            <Input
              ref={codeRef}
              id={ids.code}
              value={code}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errors.code ? true : undefined}
              aria-describedby={errors.code ? `${ids.code}-error` : editing ? undefined : `${ids.code}-hint`}
              className="h-9 font-mono"
              onChange={(event) => {
                setCode(event.target.value);
                setCodeTouched(true);
                setErrors((e) => ({ ...e, code: undefined }));
              }}
            />
          </Field>
        </div>

        {creatingCategory && (
          <div role="group" aria-label="New category" className="grid gap-4 rounded-lg border p-4">

            <div>
              <Field label="New category name" htmlFor={ids.newName} error={errors.category}>
                <Input
                  ref={newNameRef}
                  id={ids.newName}
                  value={newName}
                  placeholder="e.g. Laptops"
                  autoComplete="off"
                  aria-invalid={errors.category ? true : undefined}
                  aria-describedby={errors.category ? `${ids.newName}-error` : undefined}
                  className="h-9 bg-background"
                  onChange={(event) => {
                    setNewName(event.target.value);
                    setErrors((e) => ({ ...e, category: undefined }));
                    suggestFor(NEW_CATEGORY, event.target.value);
                  }}
                />
              </Field>
            </div>

            <PickerGroup legend="Icon">
              {CATEGORY_ICONS.map((icon) => (
                <PickerOption
                  key={icon}
                  name="category-icon"
                  label={ICON_LABELS[icon]}
                  checked={newIcon === icon}
                  onChange={() => setNewIcon(icon)}
                >
                  <CategoryIcon
                    category={{ id: icon, name: icon, icon, color: newColor }}
                    className="size-9 rounded-md"
                  />
                </PickerOption>
              ))}
            </PickerGroup>

            <PickerGroup legend="Colour">
              {CATEGORY_COLORS.map((color) => (
                <PickerOption
                  key={color}
                  name="category-color"
                  label={COLOR_LABELS[color]}
                  checked={newColor === color}
                  round
                  onChange={() => setNewColor(color)}
                >
                  <span className={cn("block size-7 rounded-full", solidColorClasses[color])} />
                </PickerOption>
              ))}
            </PickerGroup>
          </div>
        )}

        <Field label="Description" htmlFor={ids.description} optional>
          <Textarea
            id={ids.description}
            value={description}
            rows={3}
            placeholder="What it is and anything people should know"
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>

        <Field label="Location" htmlFor={ids.location} optional>
          <Input
            id={ids.location}
            value={location}
            placeholder="e.g. Bay 3"
            autoComplete="off"
            className="h-9"
            onChange={(event) => setLocation(event.target.value)}
          />
        </Field>

        {editing && (
          <Field label="Status" labelId={ids.status} hint={statusHint}>
            <Select
              items={STATUS_OPTIONS}
              value={status}
              onValueChange={(value) => {
                if (value === "active" || value === "out_of_service") setStatus(value);
              }}
            >
              <SelectTrigger
                aria-labelledby={ids.status}
                aria-describedby={statusHint ? `${ids.status}-hint` : undefined}
                className="h-9 w-full data-[size=default]:h-9"
              >
                <StatusDot tone={status === "active" ? (lockedOut ? "out" : "free") : "off"} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectItem value="active">In service</SelectItem>
                <SelectItem value="out_of_service" disabled={lockedOut}>
                  Out of service
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}

        <Field
          label="Photo"
          labelId={ids.photo}
          optional
          error={errors.photo}
          hint={photoBusy ? "Preparing photo…" : "It's resized to fit before it's saved in this browser."}
        >
          <div className="flex items-center gap-3">
            {photo ? (
              <img
                src={photo}
                alt={`Photo of ${name.trim() || "this item"}`}
                className="size-20 shrink-0 rounded-lg object-cover ring-1 ring-foreground/10"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-dashed bg-muted/40 text-muted-foreground"
              >
                <ImagePlus className="size-6" />
              </span>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                ref={photoButtonRef}
                type="button"
                variant="outline"
                disabled={photoBusy}
                aria-describedby={errors.photo ? `${ids.photo}-error` : `${ids.photo}-hint`}
                onClick={() => fileRef.current?.click()}
              >
                {photo ? "Replace photo" : "Choose photo"}
              </Button>
              {photo && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={photoBusy}
                  onClick={() => {
                    setPhoto(undefined);
                    setErrors((e) => ({ ...e, photo: undefined }));
                    photoButtonRef.current?.focus();
                  }}
                >
                  Remove photo
                </Button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Clear it, so choosing the same file again still fires.
                event.target.value = "";
                void choosePhoto(file);
              }}
            />
          </div>
        </Field>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Close
          </Button>
          <Button type="submit" disabled={photoBusy}>
            {editing ? "Save changes" : "Add item"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/** A label, a control, and an error or hint underneath. */
function Field(props: {
  label: string;
  htmlFor?: string;
  labelId?: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const describedBy = props.htmlFor ?? props.labelId;
  return (
    <div className={cn("grid content-start gap-1.5", props.className)}>
      <Label htmlFor={props.htmlFor} id={props.labelId}>
        {props.label}
        {props.optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {props.children}
      {props.error ? (
        <p id={`${describedBy}-error`} className="text-sm text-destructive">
          {props.error}
        </p>
      ) : (
        props.hint && (
          <p id={`${describedBy}-hint`} className="text-xs text-muted-foreground">
            {props.hint}
          </p>
        )
      )}
    </div>
  );
}

function PickerGroup(props: { legend: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{props.legend}</legend>
      <div className="flex flex-wrap gap-2">{props.children}</div>
    </fieldset>
  );
}

/** A visually custom radio button: the native input stays for keyboard and screen readers. */
function PickerOption(props: {
  name: string;
  label: string;
  checked: boolean;
  round?: boolean;
  onChange(): void;
  children: ReactNode;
}) {
  return (
    <label className="relative cursor-pointer" title={props.label}>
      <input
        type="radio"
        name={props.name}
        checked={props.checked}
        onChange={props.onChange}
        aria-label={props.label}
        className="peer sr-only"
      />
      <span
        className={cn(
          "flex items-center justify-center outline-2 outline-offset-2 outline-transparent transition-[outline-color] peer-checked:outline-foreground peer-focus-visible:outline-ring",
          props.round ? "rounded-full" : "rounded-lg",
        )}
      >
        {props.children}
      </span>
    </label>
  );
}
