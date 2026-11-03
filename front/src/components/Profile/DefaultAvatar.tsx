type DefaultAvatarProps = {
  name?: string;
  className?: string;
};

export default function DefaultAvatar({ name, className = "" }: DefaultAvatarProps) {
  const initial = (name?.trim()?.[0] || "U").toUpperCase();

  return (
    <div
      className={`w-full h-full rounded-full bg-blue-600 text-white flex items-center justify-center font-bold select-none shadow-sm ${className}`}
    >
      <span className="text-inherit leading-none">{initial}</span>
    </div>
  );
}
