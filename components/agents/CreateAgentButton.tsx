"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";

export function CreateAgentButton({ children }: { children?: React.ReactNode }) {
    return (
        <Link href="/createagent">
            <Button className="bg-primary text-black hover:bg-primary/80">{children ?? "Create Agent"}</Button>
        </Link>
    );
}

export default CreateAgentButton;
