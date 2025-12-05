"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";

export function VaultCreateDialog() {
  return (
    <Link href="/vaults/create">
      <Button className="bg-primary text-black hover:bg-primary/80">Create PADD</Button>
    </Link>
  );
}
