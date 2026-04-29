import { ThemeToggle } from '@/components/theme-toggle';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex gradient-bg relative">
      {/* Aurora glow */}
      <div className="aurora-glow" />

      {/* Theme toggle */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeToggle />
      </div>

      {/* Left side - branding */}
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center p-12 relative z-10">
        <div className="max-w-md">
          <h1 className="text-4xl font-serif font-bold mb-4 text-foreground">ConstructFlow</h1>
          <p className="text-lg text-muted-foreground">
            Streamline your inventory and equipment management with our modern,
            intuitive system. Track stock levels, manage equipment maintenance,
            and generate insightful reports.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="glass-card rounded-xl p-4">
              <h3 className="font-semibold text-foreground">Real-time Tracking</h3>
              <p className="text-sm text-muted-foreground">Monitor inventory levels instantly</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <h3 className="font-semibold text-foreground">Equipment Management</h3>
              <p className="text-sm text-muted-foreground">Track assets and maintenance</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <h3 className="font-semibold text-foreground">Smart Alerts</h3>
              <p className="text-sm text-muted-foreground">Never run out of stock</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <h3 className="font-semibold text-foreground">Detailed Reports</h3>
              <p className="text-sm text-muted-foreground">Data-driven insights</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right side - forms */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 relative z-10">
        <div className="w-full max-w-md glass-panel rounded-2xl p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
