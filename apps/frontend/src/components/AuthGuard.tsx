"use client";

// import { useAuth } from "@/contexts/AuthContext"; // TODO: use later when login is ready
// import { useRouter } from "next/navigation"; // TODO: use later when login is ready
// import { useEffect } from "react"; // TODO: use later when login is ready

export function AuthGuard({ children }: { children: React.ReactNode }) {
  // TODO: use later when login is ready
  // const { user, loading } = useAuth();
  // const router = useRouter();

  // useEffect(() => {
  //   if (!loading && !user) {
  //     router.push("/login");
  //   }
  // }, [user, loading, router]);

  // if (loading) {
  //   return (
  //     <div className="flex items-center justify-center min-h-screen bg-background">
  //       <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  //     </div>
  //   );
  // }

  // if (!user) {
  //   return null;
  // }

  return <>{children}</>;
}
