export function Logo({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/bugpilot.svg"
      alt=""
      width={size}
      height={size}
      className="shrink-0"
    />
  );
}
