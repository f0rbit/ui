// Components
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize, type ButtonTone } from "./components/button";
export { Badge, type BadgeProps, type BadgeVariant, type BadgeSize, type BadgeShape } from "./components/badge";
export {
	Card,
	CardHeader,
	CardTitle,
	CardDescription,
	CardContent,
	CardFooter,
	type CardProps,
	type CardVariant,
} from "./components/card";
export { Input, Textarea, Select, type InputProps, type TextareaProps, type SelectProps } from "./components/input";
export { NumberInput, type NumberInputProps } from "./components/number-input";
export { Status, type StatusProps, type StatusState, type StatusVariant } from "./components/status";
export { Stat, type StatProps, type StatDelta, type StatDeltaTone, type StatDeltaDirection } from "./components/stat";
export { StatStrip, type StatStripProps, type StatStripItem } from "./components/stat-strip";
export { Spinner, type SpinnerProps, type SpinnerSize } from "./components/spinner";
export { Chevron, type ChevronProps, type ChevronFacing } from "./components/chevron";
export {
	IconClose,
	IconSearch,
	IconMore,
	IconExternal,
	IconBookmark,
	IconMinus,
	IconPlus,
	IconChevronLeft,
	IconChevronRight,
	IconCalendar,
	IconArrowUp,
	IconArrowDown,
	IconCopy,
	IconLink,
	IconCheck,
	IconMoon,
	IconArrowLeft,
	IconArrowRight,
	IconArrowUpRight,
	IconArrowLeftRight,
	IconArrowBigUp,
	IconCornerDownLeft,
	IconCommand,
	IconTriangleAlert,
	IconInfo,
	IconPencil,
	IconFolder,
	IconTrash,
	type IconProps,
} from "./components/icon";
export { Empty, type EmptyProps } from "./components/empty";
export { ErrorState, type ErrorStateProps } from "./components/error-state";
export {
	Modal,
	ModalHeader,
	ModalTitle,
	ModalBody,
	ModalFooter,
	type ModalProps,
	type ModalPlacement,
	type ModalInitialFocus,
} from "./components/modal";
export {
	Dropdown,
	DropdownMenu,
	DropdownItem,
	DropdownDivider,
	type DropdownProps,
	type DropdownTriggerProps,
	type DropdownMenuAlign,
	type DropdownMenuProps,
	type DropdownItemProps,
} from "./components/dropdown";
export { Clamp, type ClampProps } from "./components/clamp";
export { Collapsible, type CollapsibleProps, type CollapsibleHeadingLevel } from "./components/collapsible";
export {
	Accordion,
	AccordionItem,
	type AccordionProps,
	type AccordionSingleProps,
	type AccordionMultipleProps,
	type AccordionItemProps,
	type AccordionHeadingLevel,
} from "./components/accordion";
export { Stepper, Step, type StepperProps, type StepProps, type StepStatus } from "./components/stepper";
export {
	Tabs,
	TabList,
	Tab,
	TabPanel,
	type TabsProps,
	type TabListProps,
	type TabProps,
	type TabPanelProps,
} from "./components/tabs";
export { Checkbox, type CheckboxProps } from "./components/checkbox";
export { RadioGroup, type RadioGroupProps, type RadioOption } from "./components/radio-group";
export {
	Slider,
	clampRange,
	type SliderProps,
	type SliderSingleProps,
	type SliderRangeProps,
} from "./components/slider";
export { Toggle, type ToggleProps } from "./components/toggle";
export { FormField, type FormFieldProps } from "./components/form-field";
export { FileDrop, partitionFiles, type FileDropProps, type FileRejection } from "./components/file-drop";
export {
	Timeline,
	type TimelineProps,
	type TimelineItem,
	type TimelineItemVariant,
	type TimelineTone,
} from "./components/timeline";
export { ChipInput, type ChipInputProps, type ChipInputLayout } from "./components/chip-input";
export {
	Tree,
	buildTree,
	type TreeProps,
	type TreeNode,
	type TreeNodeState,
	type FlatTreeItem,
} from "./components/tree";
export {
	MultiSelect,
	type MultiSelectProps,
	type MultiSelectOption,
	type MultiSelectLayout,
} from "./components/multi-select";
export {
	NavList,
	NavGroup,
	NavItem,
	type NavListProps,
	type NavGroupProps,
	type NavItemProps,
} from "./components/nav-list";
export {
	CommandPalette,
	type CommandPaletteProps,
	type CommandPaletteCommand,
	type CommandPaletteOrder,
	type CommandPaletteQueryAction,
} from "./components/command-palette";
export {
	Combobox,
	type ComboboxProps,
	type ComboboxOption,
	type ComboboxSelectProps,
	type ComboboxFreeProps,
	type ComboboxAsyncSelectProps,
	type ComboboxAsyncFreeProps,
	type ComboboxLoader,
} from "./components/combobox";
export { ContextMenu, type ContextMenuProps } from "./components/context-menu";

// Feedback + layout
export { Banner, bannerToneVars, type BannerProps, type BannerTone, type BannerSize } from "./components/banner";
export {
	Toaster,
	toast,
	dismissToast,
	toastPromise,
	type ToastPromiseOptions,
	type ToastPromiseMessage,
	type ToasterProps,
	type ToastOptions,
	type ToastTone,
	type ToastAction,
	type ToastItem,
} from "./components/toast";
export {
	AlertDialog,
	AlertDialogHost,
	confirmDialog,
	type AlertDialogProps,
	type AlertDialogTone,
	type ConfirmDialogOptions,
} from "./components/alert-dialog";
export { Tooltip, type TooltipProps, type TooltipPlacement } from "./components/tooltip";
export { Popover, type PopoverProps, type PopoverTriggerProps, type PopoverPlacement } from "./components/popover";
export { Calendar, type CalendarProps } from "./components/calendar";
export { DatePicker, type DatePickerProps } from "./components/date-picker";
export {
	addDays,
	addMonths,
	compareIso,
	daysInMonth,
	formatIsoDate,
	monthWeeks,
	parseIsoDate,
	todayIso,
	weekdayOf,
	type IsoDate,
	type ParsedIsoDate,
} from "./components/calendar-date";
export {
	SegmentedControl,
	type SegmentedControlProps,
	type SegmentedItem,
	type SegmentedControlSize,
} from "./components/segmented-control";
export { PageHeader, type PageHeaderProps, type PageHeaderActionsAlign } from "./components/page-header";
export { Section, type SectionProps } from "./components/section";
export { Fieldset, type FieldsetProps } from "./components/fieldset";
export {
	KeyValue,
	KeyValueRow,
	type KeyValueProps,
	type KeyValueRowProps,
	type KeyValueItem,
} from "./components/key-value";
export {
	Separator,
	type SeparatorProps,
	type SeparatorHorizontalProps,
	type SeparatorVerticalProps,
} from "./components/separator";
export {
	Toolbar,
	ToolbarSeparator,
	type ToolbarProps,
	type ToolbarOrientation,
	type ToolbarSeparatorProps,
} from "./components/toolbar";
export {
	Splitter,
	splitFromPointer,
	clampSplit,
	type SplitterProps,
	type SplitterOrientation,
} from "./components/splitter";

// Data display
export { ListRow, ListRowGroup, type ListRowProps, type ListRowGroupProps } from "./components/list-row";
export { DataTable, type DataTableProps, type DataTableColumn, type DataTableAlign } from "./components/data-table";
export type { DataTableSort, DataTableSortDirection, DataTableSortValue } from "./components/data-table-model";
export { CodeBlock, type CodeBlockProps, type ClipboardWriter } from "./components/code-block";
export { Skeleton, type SkeletonProps } from "./components/skeleton";
export { Breadcrumb, type BreadcrumbProps, type BreadcrumbItem } from "./components/breadcrumb";
export { Kbd, type KbdProps } from "./components/kbd";
export {
	Avatar,
	AvatarGroup,
	initials,
	type AvatarProps,
	type AvatarSize,
	type AvatarGroupProps,
	type AvatarGroupItem,
} from "./components/avatar";
export { Pagination, paginationItems, type PaginationProps, type PaginationItem } from "./components/pagination";
export {
	Progress,
	Meter,
	type ProgressProps,
	type ProgressTone,
	type MeterProps,
	type MeterTone,
} from "./components/progress";
export { ProgressRing, type ProgressRingProps } from "./components/progress-ring";
export {
	MiniChart,
	type MiniChartProps,
	type MiniChartSeries,
	type MiniChartPoint,
	type MiniChartSize,
	type MiniChartTone,
} from "./components/mini-chart";
export {
	niceTicks,
	linearScale,
	nearestIndex,
	formatCompact,
	formatNumber,
	formatDay,
} from "./components/mini-chart-scale";
export {
	axisPercent,
	spanPercent,
	durationTicks,
	clockTicks,
	formatDuration,
	formatClock,
	dayShift,
	zoneOffsetMinutes,
	type TimeRange,
	type ClockStepMinutes,
	type AxisTick,
} from "./components/time-axis";
export { JsonTree, type JsonTreeProps, type JsonValue } from "./components/json-tree";
export { LogViewer, type LogViewerProps, type LogLine, type LogLevel } from "./components/log-viewer";
export {
	Waterfall,
	type WaterfallProps,
	type WaterfallSpan,
	type WaterfallTone,
	type WaterfallColumn,
	type WaterfallMark,
} from "./components/waterfall";
export { DiffView, parseUnifiedDiff, diffLines, collapseContext, type DiffViewProps } from "./components/diff-view";
export type { DiffEntry, DiffFold, DiffLine } from "./components/diff-model";

// CalendarHeatmap (1.2.0)
export { CalendarHeatmap, type CalendarHeatmapProps } from "./components/calendar-heatmap";
export { heatmapWeeks, isOutsideRange, levelOf, quantileThresholds } from "./components/heatmap-model";

// OverlapFinder (1.3.0)
export {
	OverlapFinder,
	type OverlapFinderProps,
	type OverlapFinderText,
	type OverlapLane,
	type OverlapBusy,
} from "./components/overlap-finder";

// ImpactPreview (1.3.0) [anchor: impact-preview]
export {
	ImpactPreview,
	type ImpactPreviewProps,
	type ImpactPreviewText,
	type ImpactMember,
	type ImpactSummary,
} from "./components/impact-preview";

// SettingTrace (1.3.0)
export { SettingTrace, type SettingTraceProps, type SettingTraceText } from "./components/setting-trace";
export { traceOf, templateParts } from "./components/setting-trace-model";
export type {
	SettingLayer,
	SettingLayerSet,
	SettingLayerInherit,
	SettingLayers,
	SettingStatus,
	Trace,
	TraceRow,
	TemplatePart,
} from "./components/setting-trace-model";

// OtpInput (1.3.0)
export { OtpInput, type OtpInputProps, type OtpCharset } from "./components/otp-input";

// HoverCard (1.3.0)
export { HoverCard, type HoverCardProps } from "./components/hover-card";

// Design tokens
export { tokens, type TokenName, type TokenMap, type Theme } from "./styles/tokens";

// CommentThread (1.4.0) — CommentThread first in its block
export {
	CommentThread,
	buildComments,
	type CommentThreadProps,
	type CommentThreadText,
	type CommentCollapse,
	type CommentItem,
	type LiveComment,
	type DeletedComment,
	type CommentRole,
	type CommentTime,
	type CommentAction,
	type CommentRow,
} from "./components/comment-thread";
