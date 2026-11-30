'use client';
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import BottlePicker from "@/src/app/components/blend/BottlePicker";
import PageIntro from "@/src/app/components/PageIntro";
import { DEFAULT_BOTTLE_ID } from "@/src/app/lib/blend/bottleShapes";
import { DEFAULT_COLOR_ID } from "@/src/app/lib/blend/perfumeColors";
import { BLEND_PATH } from "@/src/app/lib/blend/blendParams";
import styles from "./home.module.css";

/**
 * 홈 첫 화면 — /blend 첫 단계와 같은 병 고르기(BottlePicker)를 향수 색 칸 없이 보여 주고,
 * 고른 병을 들고 /blend로 넘어간다. 향수 색·향 고르기는 /blend에서 한다.
 */
const HomeBlendEntry = () => {
    const router = useRouter();

    const handleStart = useCallback(
        (bottleId: string) => router.push(`${BLEND_PATH}?bottle=${bottleId}`),
        [router],
    );

    return (
        <BottlePicker
            initialBottleId={DEFAULT_BOTTLE_ID}
            initialColorId={DEFAULT_COLOR_ID}
            showColors={false}
            nextLabel="이 병으로 만들기"
            onNext={handleStart}
        >
            <PageIntro
                eyebrow="나만의 향수 만들기"
                title="병과 향을 골라 나만의 향수를 만들어 보세요."
                description="처음 향, 중심 향, 남는 향을 차례로 고르면 고른 향과 비슷한 실제 향수를 찾아 드려요."
                className={`blend-picker__head ${styles.entryHead}`}
            />
        </BottlePicker>
    );
};

export default HomeBlendEntry;
