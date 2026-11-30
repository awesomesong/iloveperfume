'use client';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import clsx from "clsx";
import BottleOption from "./BottleOption";
import BottlePreview from "./BottlePreview";
import BlendStepActions from "./BlendStepActions";
import PerfumeColorPicker from "./PerfumeColorPicker";
import { BOTTLE_SHAPES, pickOtherBottleId } from "@/src/app/lib/blend/bottleShapes";
import { getPerfumeColor } from "@/src/app/lib/blend/perfumeColors";

/** 선택지 칸의 작은 병은 고른 향수 색과 상관없이 늘 클리어 — 화면이 한 색으로 뒤덮이지 않게 */
const OPTION_TINT = getPerfumeColor("clear").liquidStyle;

type Props = {
    initialBottleId: string;
    initialColorId: string;
    /** 병을 바꿀 때마다 — /blend는 주소(쿼리스트링)에 남긴다 */
    onSelect?: (bottleId: string) => void;
    /** 향수 색을 바꿀 때마다 — /blend는 주소(쿼리스트링)에 남긴다 */
    onColorSelect?: (colorId: string) => void;
    /** 다음 버튼 — 지금 고른 병을 넘긴다 */
    onNext: (bottleId: string) => void;
    /** 다음 버튼 글자 — 기본 "다음" */
    nextLabel?: string;
    /** 향수 색 견본을 보여 줄지 — 홈 첫 화면은 숨기고 initialColorId 색으로만 그린다 */
    showColors?: boolean;
    /** 제목 영역 — 부모가 만든 요소를 그대로 받아, 병을 바꿔도 다시 그리지 않는다 */
    children: ReactNode;
};

/**
 * 병 모양과 향수 색 선택 — 큰 미리보기 하나와 병 선택지, 그 아래 색 견본.
 * /blend 첫 단계와 홈 첫 화면이 함께 쓴다. 병이나 색을 바꾸면 미리보기와 선택이 바뀐 두 칸만 다시 그린다.
 * 스타일은 globals.css의 .blend-*.
 */
const BottlePicker = ({
    initialBottleId,
    initialColorId,
    onSelect,
    onColorSelect,
    onNext,
    nextLabel,
    showColors = true,
    children,
}: Props) => {
    const [selectedId, setSelectedId] = useState(initialBottleId);
    const [colorId, setColorId] = useState(initialColorId);
    const optionsRef = useRef<HTMLFieldSetElement>(null);

    const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setSelectedId(event.target.value);
    }, []);

    const handleColorChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setColorId(event.target.value);
    }, []);

    useEffect(() => {
        onColorSelect?.(colorId);
    }, [colorId, onColorSelect]);

    const handleRandom = useCallback(() => {
        // 난수는 밖에서 뽑아 상태 갱신 함수를 순수하게 둔다
        const roll = Math.random();
        setSelectedId((current) => pickOtherBottleId(current, roll));
    }, []);

    const handleNext = useCallback(() => onNext(selectedId), [onNext, selectedId]);

    useEffect(() => {
        onSelect?.(selectedId);
        // 모바일 가로 줄에서 고른 병이 가운데로 오게 한다 (가로로만 움직여 페이지는 튀지 않는다)
        const list = optionsRef.current;
        const option = list?.querySelector<HTMLInputElement>("input:checked")?.parentElement;
        if (!list || !option) return;
        list.scrollTo({ left: option.offsetLeft - (list.clientWidth - option.offsetWidth) / 2 });
    }, [selectedId, onSelect]);

    return (
        <section className={clsx("blend-picker", !showColors && "blend-picker--no-colors")}>
            {children}
            <BottlePreview bottleId={selectedId} colorId={colorId} />
            <fieldset ref={optionsRef} className="blend-options">
                <legend className="sr-only">병 모양</legend>
                {BOTTLE_SHAPES.map((shape) => (
                    <BottleOption
                        key={shape.id}
                        shape={shape}
                        checked={shape.id === selectedId}
                        onChange={handleChange}
                        tint={OPTION_TINT}
                    />
                ))}
            </fieldset>
            {showColors && <PerfumeColorPicker selectedId={colorId} onChange={handleColorChange} />}
            <BlendStepActions secondaryLabel="랜덤" onSecondary={handleRandom} nextLabel={nextLabel} onNext={handleNext} />
        </section>
    );
};

export default BottlePicker;
