import { FragranceWithAuthor, isFragranceSource } from "@/src/app/types/fragrance";
import { apiFetch } from "@/src/app/utils/apiFetch";

type FragranceListParam = {
    pageParam: string;
    queryKey?: readonly unknown[];
};

/** queryKey: ["fragrances"](전체) 또는 ["fragrances", "source", 출처] — fragranceListKeyBySource 참고 */
export const getFragrances = async (
    { pageParam, queryKey }: FragranceListParam
): Promise<FragranceWithAuthor[]> => {
    const params = new URLSearchParams({ cursor: pageParam ?? '' });
    const source = queryKey?.[2];
    if (isFragranceSource(source)) params.set('source', source);

    const { fragrances } = await apiFetch<{ fragrances: FragranceWithAuthor[] }>(
        `/api/fragrance?${params.toString()}`,
        { defaultErrorMessage: "향수 목록을 가져오는데 실패했습니다." },
    );
    return fragrances;
};

export const getFragranceBrands = async (): Promise<string[]> => {
    const { brands } = await apiFetch<{ brands: string[] }>('/api/fragrance/brands', {
        defaultErrorMessage: '브랜드 목록을 가져오는데 실패했습니다.',
    });
    return brands;
};
