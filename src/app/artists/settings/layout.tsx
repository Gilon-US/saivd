import {ReactNode} from "react";
import {redirect} from "next/navigation";
import {requireStaff} from "@/utils/auth-roles";
import {ArtistsSettingsNav} from "./ArtistsSettingsNav";
import styles from "./settings.module.css";

export default async function ArtistsSettingsLayout({children}: {children: ReactNode}) {
  const {error} = await requireStaff();
  if (error) {
    redirect("/artists/videos");
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Staff</p>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.subtitle}>Staff tools for user management and activity.</p>
        </header>
        <ArtistsSettingsNav />
        <div className={styles.content}>{children}</div>
      </div>
    </div>
  );
}
