import { useNotebookOffer } from"../hooks/useNotebookOffer";
import { Timer, Flame, Sparkles } from"lucide-react";
import { cn } from"../lib/utils";

interface NotebookCountdownTimerProps {
  variant?:"badge" |"card" |"compact" |"banner";
  className?: string;
  showTitle?: boolean;
}

export function NotebookCountdownTimer({
  variant ="card",
  className ="",
  showTitle = true,
}: NotebookCountdownTimerProps) {
  const { isActive, timeLeft } = useNotebookOffer();

  if (!isActive) return null;

  if (variant ==="badge") {
    return (
      <div
        className={cn(
"inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-primary/10 border border-brand-primary/40 text-brand-primary text-[10px] font-mono font-bold shadow-xs",
          className
        )}
      >
        <Flame className="w-3 h-3 text-brand-primary shrink-0" />
        <span>عرض أسبوع النوت بوك:</span>
        <span className="font-black">
          {timeLeft.days}ي {timeLeft.hours}س {timeLeft.minutes}د
        </span>
      </div>
    );
  }

  if (variant ==="compact") {
    return (
      <div
        className={cn(
"flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-brand-primary/15 border border-brand-primary/15 text-xs font-semibold text-brand-primary",
          className
        )}
        dir="rtl"
      >
        <div className="flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-brand-primary shrink-0" />
          <span className="text-[11px] font-bold">ينتهي عرض الأسعار خلال:</span>
        </div>
        <div className="flex items-center gap-1 font-mono text-[11px] font-black text-brand-primary">
          <span className="bg-brand-primary/15 px-1.5 py-0.5 rounded">
            {String(timeLeft.days).padStart(2,"0")}ي
          </span>
          <span>:</span>
          <span className="bg-brand-primary/15 px-1.5 py-0.5 rounded">
            {String(timeLeft.hours).padStart(2,"0")}س
          </span>
          <span>:</span>
          <span className="bg-brand-primary/15 px-1.5 py-0.5 rounded">
            {String(timeLeft.minutes).padStart(2,"0")}د
          </span>
          <span>:</span>
          <span className="bg-brand-primary text-white px-1.5 py-0.5 rounded">
            {String(timeLeft.seconds).padStart(2,"0")}ث
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
"rounded-2xl p-4 bg-white/10 border border-brand-primary/30 backdrop-blur-xs",
        className
      )}
      dir="rtl"
    >
      {showTitle && (
        <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-brand-primary/20">
          <div className="flex items-center gap-1.5 text-brand-primary font-bold text-xs">
            <Timer className="w-4 h-4 text-brand-primary shrink-0" />
            <span>العرض ساري لفترة محدودة (أسبوع واحد فقط)</span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-primary text-white font-black">
            خصم حصري 
          </span>
        </div>
      )}

      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="bg-white/80 border border-brand-primary/15 rounded-xl p-2 shadow-xs">
          <div className="text-base sm:text-lg md:text-xl font-black font-mono text-brand-primary">
            {String(timeLeft.days).padStart(2,"0")}
          </div>
          <div className="text-[9px] sm:text-[10px] text-gray-500 font-bold">أيام</div>
        </div>

        <div className="bg-white/80 border border-brand-primary/15 rounded-xl p-2 shadow-xs">
          <div className="text-base sm:text-lg md:text-xl font-black font-mono text-brand-primary">
            {String(timeLeft.hours).padStart(2,"0")}
          </div>
          <div className="text-[9px] sm:text-[10px] text-gray-500 font-bold">ساعات</div>
        </div>

        <div className="bg-white/80 border border-brand-primary/15 rounded-xl p-2 shadow-xs">
          <div className="text-base sm:text-lg md:text-xl font-black font-mono text-brand-primary">
            {String(timeLeft.minutes).padStart(2,"0")}
          </div>
          <div className="text-[9px] sm:text-[10px] text-gray-500 font-bold">دقائق</div>
        </div>

        <div className="bg-brand-primary text-white border border-brand-primary rounded-xl p-2 shadow-xs">
          <div className="text-base sm:text-lg md:text-xl font-black font-mono">
            {String(timeLeft.seconds).padStart(2,"0")}
          </div>
          <div className="text-[9px] sm:text-[10px] text-brand-primary font-bold">ثواني</div>
        </div>
      </div>
    </div>
  );
}
