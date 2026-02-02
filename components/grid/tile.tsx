import clsx from "clsx";
import Image from "next/image";
import Label from "../label";

// Check if image URL is from our SAP media proxy
const isSapMediaUrl = (src: string | undefined): boolean => {
  if (!src || typeof src !== "string") return false;
  return src.startsWith("/api/media/");
};

export function GridTileImage({
  isInteractive = true,
  active,
  label,
  ...props
}: {
  isInteractive?: boolean;
  active?: boolean;
  label?: {
    title: string;
    amount: string;
    currencyCode: string;
    position?: "bottom" | "center";
  };
} & React.ComponentProps<typeof Image>) {
  // Use unoptimized for SAP media to bypass Next.js image optimization issues
  const srcString = typeof props.src === "string" ? props.src : undefined;
  const shouldSkipOptimization = isSapMediaUrl(srcString);

  return (
    <div
      className={clsx(
        "group flex h-full w-full items-center justify-center overflow-hidden rounded-lg border bg-white hover:border-blue-600 dark:bg-black",
        {
          relative: label,
          "border-2 border-blue-600": active,
          "border-neutral-200 dark:border-neutral-800": !active,
        },
      )}
    >
      {props.src ? (
        <Image
          className={clsx("relative h-full w-full object-contain", {
            "transition duration-300 ease-in-out group-hover:scale-105":
              isInteractive,
          })}
          unoptimized={shouldSkipOptimization}
          {...props}
        />
      ) : null}
      {label ? (
        <Label
          title={label.title}
          amount={label.amount}
          currencyCode={label.currencyCode}
          position={label.position}
        />
      ) : null}
    </div>
  );
}
