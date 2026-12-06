import { useCallback, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { SignIn } from "@/components/SignIn";
import type { User } from "@/lib/booking";
import { AppContext, useAppValue } from "@/lib/app-context";
import type { AppState } from "@/lib/store";
import { STORAGE_KEY, getSessionUserId, loadState, setSessionUserId } from "@/lib/store";

function App() {
  const [state, setState] = useState(loadState);
  const [userId, setUserId] = useState(getSessionUserId);

  // Another tab saved changes: show them here too. A null key means the
  // other tab cleared localStorage entirely.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) setState(loadState());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const signIn = useCallback((id: string) => {
    // Each person starts on their dashboard, not where the last one left off.
    history.replaceState(null, "", "#dashboard");
    setSessionUserId(id);
    setUserId(id);
  }, []);

  const signOut = useCallback(() => {
    setSessionUserId(null);
    setUserId(null);
  }, []);

  // A stored id for someone who no longer exists counts as signed out.
  const currentUser = state.users.find((u) => u.id === userId);
  if (!currentUser) return <SignIn users={state.users} onSignIn={signIn} />;

  return (
    <SignedIn
      // A fresh provider per person, so the page they land on is checked
      // against their own role.
      key={currentUser.id}
      state={state}
      setState={setState}
      currentUser={currentUser}
      signOut={signOut}
    />
  );
}

function SignedIn(props: {
  state: AppState;
  setState(state: AppState): void;
  currentUser: User;
  signOut(): void;
}) {
  const value = useAppValue(props);
  return (
    <AppContext.Provider value={value}>
      <AppShell />
    </AppContext.Provider>
  );
}

export default App;
