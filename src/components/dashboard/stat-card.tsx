import { Icon } from '@iconify/react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: string;
  iconColor?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

export function StatCard({
  title,
  value,
  description,
  icon,
  iconColor = 'text-foreground',
  trend,
  className,
}: StatCardProps) {
  return (
    <Card className={cn('', className)}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-serif font-bold tracking-tight">{value}</p>
            {description && (
              <p className="text-xs text-muted-foreground">{description}</p>
            )}
            {trend && (
              <div className="flex items-center gap-1">
                <Icon
                  icon={trend.isPositive ? 'solar:arrow-up-bold' : 'solar:arrow-down-bold'}
                  className={cn(
                    'h-3 w-3',
                    trend.isPositive ? 'text-emerald-400' : 'text-red-400'
                  )}
                />
                <p
                  className={cn(
                    'text-xs font-medium',
                    trend.isPositive ? 'text-emerald-400' : 'text-red-400'
                  )}
                >
                  {Math.abs(trend.value)}% from last month
                </p>
              </div>
            )}
          </div>
          <div className={cn(
            'h-12 w-12 rounded-xl flex items-center justify-center',
            'bg-gradient-to-br from-[var(--glass-bg)] to-transparent',
            'border border-[var(--glass-border)]'
          )}>
            <Icon icon={icon} className={cn('h-6 w-6', iconColor)} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
