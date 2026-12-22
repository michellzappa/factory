// The apps that use the factory support service. An app with its own support
// backend and its own Starlings workspace (Septena, Bipe) is not listed here.
// To join: add a row, deploy, and post from the app (services/support/README.md).

export interface SupportApp {
  /** The name a person in the inbox reads. */
  name: string;
}

export const APPS: Readonly<Record<string, SupportApp>> = {
  werk: { name: 'WERK' },
};
