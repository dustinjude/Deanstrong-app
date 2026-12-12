/**
 * Strong Points, as deanstrong.cc runs the program: 5 points per $1 on retail orders and
 * 250 welcome points for creating a free website account. The balance and reward claims
 * live on the website account, which the app can't read yet, so the app only explains the
 * program and links to it.
 */
export const STRONG_POINTS_PER_DOLLAR = 5;
export const STRONG_POINTS_WELCOME_BONUS = 250;

export interface RewardMilestone {
  points: number;
  title: string;
}

/** The reward levels deanstrong.cc lists. Update these when the website changes. */
export const STRONG_POINTS_REWARDS: RewardMilestone[] = [
  { points: 1000, title: '$10 Store Cash' },
  { points: 1250, title: "Free Dean's Team Hat" },
  { points: 2500, title: '$25 Store Cash' },
  { points: 5000, title: '$50 Store Cash' },
  { points: 6000, title: 'Free $160 Speed Limit ECU Tune' },
  { points: 7500, title: '$150 Off a $550 ECU Reflash' },
  { points: 10000, title: '$100 Store Cash' },
  { points: 50000, title: 'Free $550 ECU Reflash' },
];
