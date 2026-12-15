import {ReactNode} from "react";
import {Lockup} from "@/app/artists/_components/saivd-for-artists/Logo";
import styles from "@/components/auth/auth.module.css";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap";

export default function AuthLayout({children}: {children: ReactNode}) {
  return (
    <div className={styles.root}>
      <link rel="stylesheet" href={FONTS} />
      <div className={styles.shell}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>
            <Lockup height={36} label="Saivd" />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
