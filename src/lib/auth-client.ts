"use client";

import { createAuthClient } from "better-auth/react";
import { phoneNumberClient } from "better-auth/client/plugins";

/** Client de connexion côté navigateur (même origine que l'application). */
export const authClient = createAuthClient({ plugins: [phoneNumberClient()] });
