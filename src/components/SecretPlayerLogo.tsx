import styles from "./SecretPlayerLogo.module.css";

type SecretPlayerLogoProps = {
  variant?: "full" | "mark";
  className?: string;
  /** Disable hunt/ping loops (e.g. reduced motion). */
  staticLogo?: boolean;
  titleId?: string;
  decorative?: boolean;
};

const CORE_POINTS = "120,86 149.44,103 149.44,137 120,154 90.56,137 90.56,103";

export function SecretPlayerLogo({
  variant = "full",
  className,
  staticLogo = false,
  titleId = "sp-logo-title",
  decorative = false,
}: SecretPlayerLogoProps) {
  const isMark = variant === "mark";
  const rootClass = [
    styles.svg,
    staticLogo ? styles.static : "",
    isMark ? styles.mark : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 240"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-labelledby={decorative ? undefined : titleId}
      color="currentColor"
      className={rootClass}
    >
      {!decorative ? <title id={titleId}>Player Unknown</title> : null}
      {isMark ? (
        <>
          {/* Static splash geometry for favicon / title mark */}
          <polygon
            points="120,32 196.21,76 196.21,164 120,208 43.79,164 43.79,76"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.28}
            strokeWidth={6}
            strokeLinejoin="round"
          />
          <polygon
            points="120,58 173.69,89 173.69,151 120,182 66.31,151 66.31,89"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.5}
            strokeWidth={5}
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <polygon
            className={`${styles.a} ${styles.r4}`}
            points="120,6 218.73,63 218.73,177 120,234 21.27,177 21.27,63"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.18}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <polygon
            className={`${styles.a} ${styles.r3}`}
            points="120,32 196.21,76 196.21,164 120,208 43.79,164 43.79,76"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.3}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <polygon
            className={`${styles.a} ${styles.r2}`}
            points="120,58 173.69,89 173.69,151 120,182 66.31,151 66.31,89"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.5}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <line
            className={styles.trail}
            style={{ "--len": 114, animationDelay: "1.8s" } as React.CSSProperties}
            x1={218.73}
            y1={63}
            x2={120}
            y2={120}
          />
          <line
            className={styles.trail}
            style={{ "--len": 88, animationDelay: "2.6s" } as React.CSSProperties}
            x1={43.79}
            y1={164}
            x2={120}
            y2={120}
          />
          <line
            className={styles.trail}
            style={{ "--len": 62, animationDelay: "3.4s" } as React.CSSProperties}
            x1={173.69}
            y1={151}
            x2={120}
            y2={120}
          />
          <polygon
            className={`${styles.a} ${styles.ping}`}
            points={CORE_POINTS}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <circle
            className={styles.g}
            style={
              {
                "--dx": "-98.73px",
                "--dy": "57px",
                animationDelay: "1.8s",
              } as React.CSSProperties
            }
            cx={218.73}
            cy={63}
            r={5.5}
            fill="#7E9A88"
          />
          <circle
            className={styles.g}
            style={
              {
                "--dx": "76.21px",
                "--dy": "-44px",
                animationDelay: "2.6s",
              } as React.CSSProperties
            }
            cx={43.79}
            cy={164}
            r={5.5}
            fill="#CFE9D8"
          />
          <circle
            className={styles.g}
            style={
              {
                "--dx": "-53.69px",
                "--dy": "-31px",
                animationDelay: "3.4s",
              } as React.CSSProperties
            }
            cx={173.69}
            cy={151}
            r={5.5}
            fill="currentColor"
          />
        </>
      )}
      <polygon
        className={styles.core}
        points={CORE_POINTS}
        fill="none"
        stroke="currentColor"
        strokeWidth={8}
        strokeLinejoin="round"
      />
      <circle className={styles.dot} cx={120} cy={120} r={11} fill="currentColor" />
    </svg>
  );
}