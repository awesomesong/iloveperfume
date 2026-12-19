import Button from "./Button";
import TextField, { formClassNames } from "./TextField";
import { formInputLayout } from "./formLayoutClasses";
import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
} from "react";
import useComposition from "@/src/app/hooks/useComposition";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PublicAuthor } from "@/src/app/lib/author";
import { createFragranceReviews } from "@/src/app/lib/createFragranceReviews";
import { USER_TEXT } from "@/src/app/lib/userText";
import { FragranceReviewsDataProps, FragranceReviewType } from "@/src/app/types/fragrance";
import toast from "react-hot-toast";
import {
  prependReview,
  replaceReviewById,
  removeReviewById,
  fragranceReviewsKey,
} from "@/src/app/lib/react-query/reviewsCache";

type FormReviewProps = {
  id: string;
  user: {
    role?: string;
    id: string;
    name?: string | null | undefined;
    email?: string | null | undefined;
    image?: string | null | undefined;
  };
  /** 초기 표시할 리뷰 내용. 수정 폼에서 사용 */
  initialText?: string;
  /** 저장 버튼 텍스트 */
  submitLabel?: string;
  /** 저장 동작을 직접 처리하고 싶을 때 전달 */
  onSubmit?: (text: string) => Promise<unknown> | void;
  /** 취소 버튼 클릭 시 호출 */
  onCancel?: () => void;
  /** 컴포넌트가 나타날 때 자동으로 포커스 */
  autoFocus?: boolean;
};

const FormReview = ({
  id,
  user,
  initialText = "",
  submitLabel = "확인",
  onSubmit,
  onCancel,
  autoFocus = false,
}: FormReviewProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [review, setReview] = useState<string>(initialText);
  const [stateReview, setStateReview] = useState(Boolean(onSubmit) ? true : false);
  const queryClient = useQueryClient();

  // 한글 입력 조합 상태 관리
  const { isComposing, handleCompositionStart, handleCompositionEnd } =
    useComposition();

  useEffect(() => {
    if (autoFocus) {
      textareaRef.current?.focus();
      textareaRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [autoFocus]);

  const { mutate: createFragranceReviewsMutation } = useMutation({
    mutationFn: createFragranceReviews,
    onMutate: async ({ id, text }) => {
      await queryClient.cancelQueries({
        queryKey: fragranceReviewsKey(id),
        exact: true,
      });
      const prev = queryClient.getQueryData(fragranceReviewsKey(id)) as
        | FragranceReviewsDataProps
        | undefined;
      // 공개 응답과 같은 모양 — 이메일은 넣지 않는다.
      // 작성 중 로그아웃되면 user가 없으므로 렌더링 때가 아니라 등록할 때 만든다
      const author: PublicAuthor = { id: user.id, name: user.name, image: user.image };
      const optimisticId = `temp-${Date.now()}-${Math.random()}`;
      const optimistic: FragranceReviewType = {
        id: optimisticId,
        fragranceSlug: id,
        text,
        createdAt: new Date(),
        updatedAt: new Date(),
        author,
      };
      prependReview(queryClient, id, optimistic);

      return { prev, optimisticId, author };
    },
    onSuccess: (newData, _vars, ctx) => {
      if (!ctx?.optimisticId) return;
      replaceReviewById(queryClient, id, ctx.optimisticId, {
        ...newData.newReview,
        author: ctx.author,
      });
      // 다른 사용자 화면 반영은 API가 저장 후 소켓 서버로 직접 보낸다
    },
    onError: (error, { id, text }, context) => {
      // 에러 시 롤백
      if (context?.prev) {
        queryClient.setQueryData(fragranceReviewsKey(id), context.prev);
      }
      if (context?.optimisticId) {
        // 낙관적 업데이트로 추가된 리뷰 제거
        removeReviewById(queryClient, id, context.optimisticId);
      }

      // 입력창 복원
      setReview(text);

      const message =
        error instanceof Error ? error.message : "리뷰 등록에 실패했습니다.";
      toast.error(message);
    },
  });

  const onFocus = useCallback(() => {
    if (!user?.email) return;
    setStateReview(true);
  }, [user?.email]);

  // 리뷰 제출 로직 (공통 함수)
  const submitReview = useCallback((text: string) => {
    if (text.trim() === "") {
      textareaRef.current?.focus();
      return alert("리뷰를 입력해 주세요.");
    }

    setReview(""); // 즉시 입력창 비우기

    if (onSubmit) {
      // 커스텀 onSubmit 함수 사용
      Promise.resolve()
        .then(() => onSubmit(text))
        .then(() => {
          onCancel?.();
        })
        .catch((error) => {
          // 실패 시 입력창 복원
          setReview(text);
          console.error("리뷰 저장 실패:", error);
        });
    } else {
      // useMutation을 사용한 낙관적 업데이트
      createFragranceReviewsMutation({ id, text });
    }
  }, [onSubmit, onCancel, createFragranceReviewsMutation, id]);

  // 버튼 클릭 이벤트 핸들러
  const handleSubmitReview = useCallback(() => {
    submitReview(review);
  }, [review, submitReview]);

  // Enter 키 이벤트 핸들러
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    // 한글 입력 조합 중이면 제출하지 않음
    if (isComposing()) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();

      // 이벤트 객체에서 직접 값을 가져와서 정확한 텍스트 전달
      submitReview(e.currentTarget.value);
    }
  }, [submitReview, isComposing]);

  return (
    <div className={formInputLayout.wrapper}>
      <TextField
        ref={textareaRef}
        name="review"
        disabled={!user?.email}
        placeholder={
          user?.email
            ? "리뷰를 입력해 주세요."
            : "로그인 후에 리뷰를 작성할 수 있습니다."
        }
        value={review}
        onChange={(e) => setReview(e.target.value)}
        onFocus={onFocus}
        onKeyDown={handleKeyDown}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        variant="underlined"
        minRows={1}
        maxLength={USER_TEXT.review.max}
        description={review.length >= USER_TEXT.review.max ? USER_TEXT.review.tooLongMessage : undefined}
        classNames={formClassNames.textarea}
      />
      {stateReview && (
        <div className={formInputLayout.actions}>
          <Button
            onClick={handleSubmitReview}
            type="submit"
            size="md"
            variant="ilp"
          >
            {submitLabel}
          </Button>
          {onCancel && (
            <Button
              onClick={onCancel}
              type="button"
              variant="ghostLavender"
              size="md"
            >
              취소
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export default FormReview;
