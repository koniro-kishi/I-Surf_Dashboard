"use client";

import { useAuth } from "../../../lib/auth-context";
import ConfigPanel from "../../../components/config-panel";

export default function UbahPage() {
  const { profile } = useAuth();
  if (!profile) return null; // layout sudah menjamin profil ada

  return <ConfigPanel profile={profile} />;
}
