// Each page view fades in with a slight upward glide (CSS only, off for reduced motion; see .motion-enter in globals.css)
export default function Template({ children }) {
    return <div className="motion-enter">{children}</div>;
}
