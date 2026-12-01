import Image from "next/image";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "@/app/lib/fonts";
import styles from "./LoginShell.module.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export default function LoginShell({ title, subtitle, children, footer }) {
    return (
        <main className={`${jakarta.className} ${styles.page}`}>
            <header className={styles.header}>
                <Link href="/" className={styles.homeLink}>Back to website</Link>
            </header>

            <div className={styles.content}>
                <section className={styles.card} aria-labelledby="login-title">
                    <div className={styles.intro}>
                        <Link href="/" aria-label="AfterRender home" className={styles.logo}>
                            <Image
                                src="/logos/arlogo.png"
                                alt="AfterRender"
                                width={1932}
                                height={490}
                                sizes="152px"
                                priority
                            />
                        </Link>
                        <h1 id="login-title">{title}</h1>
                        {subtitle && <p>{subtitle}</p>}
                    </div>

                    <div className={styles.form}>{children}</div>

                    {footer && <div className={styles.footer}>{footer}</div>}
                </section>
            </div>
        </main>
    );
}
