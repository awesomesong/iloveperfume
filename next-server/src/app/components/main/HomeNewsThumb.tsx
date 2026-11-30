'use client';
import { useState } from "react";
import styles from "./home.module.css";

/**
 * 홈 뉴스 사진 — 원문 og:image를 그대로 쓴다(NoticeCard와 같은 이유로 next/image가 아닌 <img>).
 * 사진이 없거나 못 불러오면 같은 크기의 빈 판을 남겨 세 칸의 높이를 맞춘다.
 */
const HomeNewsThumb = ({ src }: { src?: string }) => {
    const [failed, setFailed] = useState(false);

    return (
        <div className={styles.newsThumb}>
            {src && !failed && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
            )}
        </div>
    );
};

export default HomeNewsThumb;
