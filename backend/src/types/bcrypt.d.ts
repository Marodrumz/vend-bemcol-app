// Minimal typings for the few bcrypt APIs we use.
// Keeps the monorepo lean without adding extra @types packages.
declare module 'bcrypt' {
  export function hash(
    data: string | Buffer,
    saltOrRounds: string | number
  ): Promise<string>;

  export function compare(
    data: string | Buffer,
    encrypted: string
  ): Promise<boolean>;
}
