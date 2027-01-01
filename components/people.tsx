import { cn } from "@/lib/cn";

/** The cat, with one eye open. */
export const Ron = () => (
  <g>
    <path
      d="M9 -2Q17 -2 15 -9"
      stroke="#c9600f"
      strokeWidth="4.600"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M9 -2Q17 -2 15 -9"
      stroke="#f08a2c"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
    <ellipse cx="2" cy="-5" rx="10" ry="6" fill="#ffffff" stroke="#8a4a1c" strokeWidth="0.8" />
    <path
      d="M1 -10.900Q9 -11 11.500 -6.500Q7 -4.500 3.500 -6.500Q0.500 -8 1 -10.900Z"
      fill="#f08a2c"
    />
    <path
      d="M-13 -9L-12.500 -17L-8.500 -13.500H-5.500L-1.500 -17L-1 -9Q-1 -4 -7 -4Q-13 -4 -13 -9Z"
      fill="#ffffff"
      stroke="#8a4a1c"
      strokeWidth="0.8"
      strokeLinejoin="round"
    />
    <path
      d="M-12.600 -9.500L-12.200 -16.300L-8.500 -13.100H-7.600Q-7.800 -10 -12.600 -9.500ZM-6.400 -13.100H-5.500L-1.800 -16.300L-1.400 -9.500Q-6.200 -10 -6.400 -13.100Z"
      fill="#f08a2c"
    />
    <path
      d="M-10 -9.800v1.700M-5.200 -8.900h2"
      stroke="#0b2f35"
      strokeWidth="1.500"
      strokeLinecap="round"
    />
    <path d="M-7.800 -6.900h1.600l-0.800 0.900z" fill="#e8637d" />
  </g>
);

/** Isla Watt, who's had the forecast and isn't sure about it. */
const Isla = () => (
  <svg viewBox="-13 -44 26 26" aria-hidden className="size-12 shrink-0 rounded-full bg-soft">
    <path d="M-8.5 -9V-19Q-8.5 -26 0 -26Q8.5 -26 8.5 -19V-9Q0 -5.500 -8.5 -9Z" fill="#17a398" />
    <path d="M3 -25.6Q8.5 -25 8.5 -19V-9Q6 -7.600 3 -7.200Z" fill="#158f86" />
    <path d="M-8.500 -33Q-10 -21 -7 -20H7Q10 -21 8.500 -33Z" fill="#c8552b" />
    <circle cx="0" cy="-32" r="8" fill="#f3c9a5" />
    <path
      d="M-8.400 -31Q-9.500 -41.500 0 -41.500Q9.500 -41.500 8.400 -31Q7 -36 2 -36.500Q-5 -36 -8.400 -31Z"
      fill="#c8552b"
    />
    <path
      d="M-3 -31.500v1.200M3 -31.500v1.200"
      stroke="#0b2f35"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M-1.600 -27.400q1.600 1.200 3.200 0"
      stroke="#0b2f35"
      strokeWidth="1"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

/** Who's talking, when it's the forecast. */
export const Speaker = ({ className }: { className?: string }) => (
  <div className={cn("flex items-center gap-3", className)}>
    <Isla />
    <p className="leading-tight">
      <span className="block font-bold">Isla Watt</span>
      <span className="text-sm text-muted">Market analyst. Knows why everything moved</span>
    </p>
  </div>
);
