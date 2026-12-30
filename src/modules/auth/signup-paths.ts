export const signupKinds = { CLIENT: "client", PROVIDER: "restaurant", LIVREUR: "livreur" } as const;
export type SignupRole = keyof typeof signupKinds;

export function signupPath(role: SignupRole) {
  return `/register/${signupKinds[role]}`;
}
export function roleForSignupKind(kind: string): SignupRole | undefined {
  return (Object.keys(signupKinds) as SignupRole[]).find(role => signupKinds[role] === kind);
}
