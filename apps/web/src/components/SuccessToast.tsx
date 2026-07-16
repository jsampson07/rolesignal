import { useEffect, useState } from "react";

const VISIBLE_MS = 5000;

type SuccessToastProps = {
  message: string;
  onDismiss: () => void;
};

export function SuccessToast({ message, onDismiss }: SuccessToastProps) {
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsFading(true);
    }, VISIBLE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      className={`success-toast${isFading ? " success-toast--fading" : ""}`}
      role="status"
      onTransitionEnd={(event) => {
        if (isFading && event.propertyName === "opacity") {
          onDismiss();
        }
      }}
    >
      {message}
    </div>
  );
}
