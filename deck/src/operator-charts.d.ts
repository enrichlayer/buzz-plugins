// Types for operator-charts.js, the generated bundle of the Operator page's charts (@nivo bar charts and @el/ui's
// progress bar and stat row; their licenses are at the top of that file), drawn with the host's React.
import type * as React from "react";
import type { FunctionComponent, ReactNode } from "react";

/** A bar of a distribution: its label and count, drawn in the colour of its tone (primary when unknown). */
export type DistributionEntry = { label: string; value: number; tone?: string | undefined };
/** One day's reading of a daily chart; a reading that is not a finite number is left out. */
export type DailySample = { day: string; value: number | null };
/** A reading of a stat row. */
export type StatItem = { label: string; value: ReactNode; title?: string };

export type OperatorCharts = {
  /** A horizontal distribution with its key; compact draws the bar alone. */
  Distribution: FunctionComponent<{ title: string; entries: DistributionEntry[]; compact?: boolean }>;
  /** A day-by-day history with its latest reading, drawn once there are two readings. */
  DailyBars: FunctionComponent<{ title: string; samples: DailySample[]; unit: string; maximum?: number }>;
  /** A progress bar from 0 to 100, with a label and an optional reading. */
  ProgressBar: FunctionComponent<{ value: number; label?: ReactNode; display?: ReactNode; className?: string }>;
  /** Readings side by side. */
  StatRow: FunctionComponent<{ items: StatItem[]; className?: string }>;
};

export function createOperatorCharts(hostReact: typeof React): OperatorCharts;
