"use client";
import React from "react";
import { useRouter } from "next/navigation";
import AvatarEditor from "@/components/profile/AvatarEditor";
import { useToast } from "./Toaster";

// Profile photo on the customer profile page. After a change, refresh so the sidebar shows it too.
export default function ProfileAvatar({ name, email, image }) {
    const router = useRouter();
    const toast = useToast();
    return (
        <AvatarEditor
            name={name}
            email={email}
            image={image}
            fallbackClass="bg-gray-200 text-gray-900"
            notify={(type, title, message) => toast[type](message ? `${title}. ${message}` : title)}
            onChanged={() => router.refresh()}
        />
    );
}
