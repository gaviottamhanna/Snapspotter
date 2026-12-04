import * as Crypto from 'expo-crypto';

/** UUIDs are made on the device so a row keeps the same id offline and on the server. */
export const newId = (): string => Crypto.randomUUID();
