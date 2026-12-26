import logo from "../assets/logo.png";
import indusLogo from "../assets/indus-logo.png";

export default function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="mb-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <img src={logo} alt="SocialGen AI logo" className="h-16 w-16 object-contain" />
        <img src={indusLogo} alt="Indus logo" className="h-20 w-12 object-contain" />
      </div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-normal text-white md:text-4xl">{title}</h1>
          {description && <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
