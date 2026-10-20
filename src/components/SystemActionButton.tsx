type SystemActionButtonProps = {
  disabled: boolean;
  onClick: () => void;
};

export function SystemActionButton({ disabled, onClick }: SystemActionButtonProps) {
  return (
    <button
      className="group absolute bottom-4 right-4 z-30 inline-flex items-center rounded-full border border-red-300/25 bg-red-950/70 px-4 py-2 text-xs font-semibold text-red-50 shadow-[0_0_28px_rgba(127,29,29,0.22)] backdrop-blur-xl transition duration-300 hover:border-red-200/50 hover:bg-red-900/85 disabled:border-white/10 disabled:bg-zinc-950/50 disabled:text-zinc-500 disabled:shadow-none"
      type="button"
      disabled={disabled}
      onClick={onClick}
    >
      <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-red-300 shadow-[0_0_12px_rgba(248,113,113,0.9)] transition group-disabled:bg-zinc-600 group-disabled:shadow-none" />
      Stop
    </button>
  );
}
