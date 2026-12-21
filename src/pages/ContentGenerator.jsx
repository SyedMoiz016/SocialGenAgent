import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarClock, CheckCircle2, Copy, Download, Hash, ImageIcon, Link2, Loader2, LockKeyhole, Plus, RefreshCw, Save, Send, UserRound, WandSparkles, X } from "lucide-react";
import AIGenerationLoader from "../components/AIGenerationLoader";
import GlassCard from "../components/GlassCard";
import LoadingSkeleton from "../components/LoadingSkeleton";
import PageHeader from "../components/PageHeader";
import { downloadGeneratedContent, downloadGeneratedImage, generateContentWithAgent, generateImageWithAgent } from "../services/contentApi";
import { createCampaign } from "../services/campaignApi";
import { getConnectedAccounts, publishGeneratedContent, scheduleGeneratedContent } from "../services/socialApi";

const platforms = ["Instagram", "Facebook", "LinkedIn", "X"];
const ageGroups = [
  { label: "10–20", min: 10, max: 20 },
  { label: "20–30", min: 20, max: 30 },
  { label: "30–50", min: 30, max: 50 },
];
const tones = ["Professional", "Energetic", "Casual", "Friendly", "Promotional", "Luxurious", "Playful"];
const objectives = ["Product launch", "Product awareness", "Sales promotion", "Seasonal campaign", "Engagement campaign", "New collection", "Brand story"];
const contentTypes = ["Social Media Post", "Advertisement", "Marketing Caption", "Product Description"];
const interestOptions = ["Running", "Gym and fitness", "Fashion", "Technology", "Beauty", "Travel", "Lifestyle", "Outdoors", "Home", "Food"];
const colorOptions = ["Black", "White", "Red", "Blue", "Green", "Yellow", "Pink", "Grey", "Brown", "Multi-color"];

const emptyForm = {
  productName: "",
  productDescription: "",
  productCategory: "Shoes",
  productImage: "",
  audienceAgeMin: "10",
  audienceAgeMax: "20",
  gender: "All",
  interests: [],
  customInterest: "",
  colors: [],
  customColor: "",
  sizes: [],
  customSize: "",
  objective: objectives[0],
  contentType: contentTypes[0],
  platforms: [platforms[0]],
  tone: tones[0],
  additionalInstructions: "",
  generateImage: true,
};

export default function ContentGenerator() {
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [generatedContent, setGeneratedContent] = useState([]);
  const [generatedImages, setGeneratedImages] = useState([]);
  const [connectedAccounts, setConnectedAccounts] = useState([]);
  const [selectedAccountIds, setSelectedAccountIds] = useState([]);
  const [scheduleAt, setScheduleAt] = useState("");
  const [publishLoading, setPublishLoading] = useState(false);
  const [publishMessage, setPublishMessage] = useState("");
  const [campaignMessage, setCampaignMessage] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState("content");

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const hasContent = generatedContent.length > 0;

  useEffect(() => {
    getConnectedAccounts().then(setConnectedAccounts).catch(() => setConnectedAccounts([]));
  }, []);

  const toggleValue = (key, value) => {
    setForm((current) => ({ ...current, [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value] }));
  };

  const addCustomValue = (key, inputKey) => {
    const value = String(form[inputKey] || "").trim();
    if (!value) return;
    setForm((current) => ({ ...current, [key]: [...new Set([...current[key], value])], [inputKey]: "" }));
  };

  const readProductImage = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file.");
      return;
    }
    if (file.size > 5000000) {
      setError("Product image must be smaller than 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { update("productImage", reader.result); setError(""); };
    reader.onerror = () => setError("Could not read the product image.");
    reader.readAsDataURL(file);
  };

  const togglePlatform = (platform) => toggleValue("platforms", platform);

  const runGenerator = async () => {
    const ageMin = Number(form.audienceAgeMin);
    const ageMax = Number(form.audienceAgeMax);
    if (!form.productName.trim() || !form.productDescription.trim()) {
      setError("Enter your product name and description first.");
      return;
    }
    if (!ageGroups.some((group) => group.min === ageMin && group.max === ageMax)) {
      setError("Select one of the available age groups: 10–20, 20–30, or 30–50.");
      return;
    }
    if (!form.platforms.length) {
      setError("Select at least one social media platform.");
      return;
    }

    const interests = [...new Set([...form.interests, form.customInterest.trim()].filter(Boolean))];
    const colors = [...new Set([...form.colors, form.customColor.trim()].filter(Boolean))];
    const sizes = [...new Set([...form.sizes, form.customSize.trim()].filter(Boolean))];
    const requestForm = { ...form, productCategory: "Shoes", audienceAgeMin: ageMin, audienceAgeMax: ageMax, interests, colors, sizes };

    setLoading(true);
    setError("");
    setGeneratedImages([]);
    setCampaignMessage("");
    try {
      const contents = await Promise.all(form.platforms.map((platform) => generateContentWithAgent(requestForm, platform)));
      setGeneratedContent(contents);
      setActiveTab("content");

      if (form.generateImage) {
        setImageLoading(true);
        const images = await Promise.all(form.platforms.map((platform) => generateImageWithAgent(requestForm, platform)));
        setGeneratedImages(images);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
      setImageLoading(false);
    }
  };

  const copyContent = async () => {
    if (!hasContent) return;
    const text = generatedContent.map((content) => `${content.platform}\n\n${content.caption}\n\n${content.hashtags.join(" ")}\n\n${content.callToAction}`).join("\n\n---\n\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const buildPostText = (content) => [content?.caption, content?.hashtags?.join(" "), content?.callToAction].filter(Boolean).join("\n\n");
  const findContentForAccount = (account) => generatedContent.find((content) => content.platform.toLowerCase() === (account.platform === "twitter" ? "twitter" : account.platform).toLowerCase());
  const findImageForContent = (content) => generatedImages.find((image) => String(image.platform || "").toLowerCase() === String(content?.platform || "").toLowerCase())?.imageUrl || generatedImages[0]?.imageUrl || "";

  const toggleAccount = (accountId) => setSelectedAccountIds((current) => current.includes(accountId) ? current.filter((id) => id !== accountId) : [...current, accountId]);

  const publishNow = async () => {
    const selectedAccounts = connectedAccounts.filter((account) => selectedAccountIds.includes(account._id));
    if (!selectedAccounts.length) { setPublishMessage("Select a connected account first."); return; }
    setPublishLoading(true);
    setPublishMessage("");
    try {
      for (const account of selectedAccounts) {
        const content = findContentForAccount(account) || generatedContent[0];
        await publishGeneratedContent({ socialAccountId: account._id, contentId: content?.id, text: buildPostText(content), caption: content?.caption, hashtags: content?.hashtags, callToAction: content?.callToAction, mediaUrl: findImageForContent(content) });
      }
      setPublishMessage("Post published successfully.");
    } catch (requestError) { setPublishMessage(requestError.message); } finally { setPublishLoading(false); }
  };

  const schedulePost = async () => {
    const selectedAccounts = connectedAccounts.filter((account) => selectedAccountIds.includes(account._id));
    if (!selectedAccounts.length || !scheduleAt) { setPublishMessage("Select an account and future schedule time first."); return; }
    setPublishLoading(true);
    setPublishMessage("");
    try {
      for (const account of selectedAccounts) {
        const content = findContentForAccount(account) || generatedContent[0];
        await scheduleGeneratedContent({ socialAccountId: account._id, contentId: content?.id, text: buildPostText(content), caption: content?.caption, hashtags: content?.hashtags, callToAction: content?.callToAction, mediaUrl: findImageForContent(content), scheduledAt: new Date(scheduleAt).toISOString() });
      }
      setPublishMessage("Post scheduled successfully.");
    } catch (requestError) { setPublishMessage(requestError.message); } finally { setPublishLoading(false); }
  };

  const openScheduler = async () => {
    const content = generatedContent[0];
    if (!content) {
      setPublishMessage("Generate content before opening the Scheduler.");
      return;
    }

    let selectedCampaignId = campaignId;
    if (!selectedCampaignId) {
      setCampaignMessage("Saving campaign before opening Scheduler...");
      try {
        const campaign = await createCampaignFromContent();
        selectedCampaignId = campaign?._id || "";
        if (!selectedCampaignId) {
          setPublishMessage("The campaign could not be saved, so the Scheduler was not opened.");
          return;
        }
      } catch (requestError) {
        setPublishMessage(requestError.message);
        return;
      }
    }

    navigate(`/scheduler?campaignId=${encodeURIComponent(selectedCampaignId)}&contentId=${encodeURIComponent(content.id || "")}`, {
      state: {
        schedulerDraft: {
          title: `${form.productName} ${form.objective}`.slice(0, 160),
          platform: content.platform,
          contentId: content.id,
          campaignId: selectedCampaignId,
          text: buildPostText(content),
          mediaUrl: generatedImages.find((image) => image.platform === content.platform)?.imageUrl || generatedImages[0]?.imageUrl || "",
        },
      },
    });
  };

  const createCampaignFromContent = async () => {
    const content = generatedContent[0];
    if (!content) return;
    setCampaignMessage("Saving campaign...");
    try {
      const campaign = await createCampaign({
        name: `${form.productName} ${form.objective}`.slice(0, 120),
        description: content.productDescription || form.productDescription,
        audience: `${form.audienceAgeMin}-${form.audienceAgeMax}; ${form.gender}; ${(form.interests || []).join(", ")}`,
        status: "Draft",
        progress: 0,
        productName: form.productName,
        productDescription: form.productDescription,
        productCategory: "Shoes",
        productImage: form.productImage,
        audienceAgeMin: Number(form.audienceAgeMin),
        audienceAgeMax: Number(form.audienceAgeMax),
        gender: form.gender,
        interests: form.interests,
        colors: form.colors,
        sizes: form.sizes,
        objective: form.objective,
        platforms: form.platforms,
        caption: content.caption,
        hashtags: content.hashtags,
        callToAction: content.callToAction,
        generatedImageUrl: generatedImages[0]?.imageUrl || "",
        generatedImages: generatedImages.map((image) => ({ platform: image.platform, imageUrl: image.imageUrl })),
        contentId: content.id,
        contentIds: generatedContent.map((item) => item.id).filter(Boolean),
      });
      setCampaignId(campaign?._id || "");
      setCampaignMessage("Campaign created as a draft.");
      return campaign;
    } catch (requestError) { setCampaignMessage(requestError.message); }
  };

  return <>
    <PageHeader eyebrow="Social Agent" title="Social Agent" description="Turn your own product information into platform-ready marketing content and promotional visuals." />
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <GlassCard className="p-5" hover={false}>
        <div className="space-y-5">
          <SectionTitle icon={<PackageIcon />} title="Product Information" />
          <input className="field" placeholder="Product name" value={form.productName} onChange={(event) => update("productName", event.target.value)} />
          <textarea className="field min-h-32 resize-y" placeholder="Describe your product, its real features, materials, benefits, and any verified details" value={form.productDescription} onChange={(event) => update("productDescription", event.target.value)} />
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-4"><span><span className="block text-sm font-semibold text-slate-200">Product image</span><span className="mt-1 block text-xs text-slate-500">Optional reference for the promotional visual</span></span><span className="btn-secondary px-3 py-2">Upload<input className="hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => readProductImage(event.target.files?.[0])} /></span></label>
          {form.productImage && <div className="relative overflow-hidden rounded-2xl border border-white/10"><img src={form.productImage} alt="Uploaded product" className="max-h-56 w-full object-contain bg-slate-950/40" /><button type="button" className="absolute right-3 top-3 rounded-lg bg-slate-950/80 p-2 text-white" onClick={() => update("productImage", "")} aria-label="Remove product image"><X size={16} /></button></div>}

          <SectionTitle icon={<UserRound />} title="Target Audience" />
          <select className="field" value={`${form.audienceAgeMin}-${form.audienceAgeMax}`} onChange={(event) => { const group = ageGroups.find((item) => `${item.min}-${item.max}` === event.target.value); if (group) setForm((current) => ({ ...current, audienceAgeMin: String(group.min), audienceAgeMax: String(group.max) })); }}><option value="10-20">10–20</option><option value="20-30">20–30</option><option value="30-50">30–50</option></select>
          <select className="field" value={form.gender} onChange={(event) => update("gender", event.target.value)}><option>All</option><option>Male</option><option>Female</option></select>
          <ChoiceGroup label="Customer interests" items={interestOptions} values={form.interests} onToggle={(value) => toggleValue("interests", value)} />
          <CustomEntry value={form.customInterest} placeholder="Custom interest" onChange={(value) => update("customInterest", value)} onAdd={() => addCustomValue("interests", "customInterest")} />
          <SelectedValues values={form.interests} onRemove={(value) => toggleValue("interests", value)} />

          <SectionTitle icon={<Hash />} title="Product Variants" />
          <ChoiceGroup label="Colors (optional)" items={colorOptions} values={form.colors} onToggle={(value) => toggleValue("colors", value)} />
          <CustomEntry value={form.customColor} placeholder="Custom color" onChange={(value) => update("customColor", value)} onAdd={() => addCustomValue("colors", "customColor")} />
          <SelectedValues values={form.colors} onRemove={(value) => toggleValue("colors", value)} />
          <div><p className="mb-2 text-sm font-semibold text-slate-300">Shoe sizes (optional)</p><CustomEntry value={form.customSize} placeholder="Add shoe size (for example: 39)" onChange={(value) => update("customSize", value)} onAdd={() => addCustomValue("sizes", "customSize")} /></div>
          <SelectedValues values={form.sizes} onRemove={(value) => toggleValue("sizes", value)} />

          <SectionTitle icon={<WandSparkles />} title="Campaign Settings" />
          <select className="field" value={form.objective} onChange={(event) => update("objective", event.target.value)}>{objectives.map((item) => <option key={item}>{item}</option>)}</select>
          <select className="field" value={form.contentType} onChange={(event) => update("contentType", event.target.value)}>{contentTypes.map((item) => <option key={item}>{item}</option>)}</select>
          <MultiSegmented label="Platforms" items={platforms} values={form.platforms} onChange={togglePlatform} />
          <Segmented label="Tone" items={tones} value={form.tone} onChange={(value) => update("tone", value)} />
          <textarea className="field min-h-20 resize-y" placeholder="Additional instructions (optional)" value={form.additionalInstructions} onChange={(event) => update("additionalInstructions", event.target.value)} />
          <Toggle label="Generate promotional image" checked={form.generateImage} onChange={() => update("generateImage", !form.generateImage)} />
          <button className="btn-primary w-full" type="button" onClick={runGenerator} disabled={loading || imageLoading}>{loading ? <Loader2 size={18} className="animate-spin" /> : <WandSparkles size={18} />} {loading ? "Generating content..." : "Generate Marketing Content"}</button>
          {error && <div className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-4 text-sm leading-6 text-rose-100">{error}</div>}
        </div>
      </GlassCard>

      <GlassCard className="p-5" hover={false}>
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Generated Marketing Content</h2><span className="rounded-full border border-fuchsia-300/20 bg-fuchsia-400/10 px-3 py-1 text-xs text-fuchsia-100">{hasContent ? `${generatedContent.length} saved` : "AI draft"}</span></div>
        <div className="mb-5 grid gap-2 sm:grid-cols-3">{[{ key: "content", label: "Content" }, { key: "audience", label: "Audience Analysis" }, { key: "visuals", label: "Promotional Image" }].map((tab) => <button key={tab.key} type="button" className={activeTab === tab.key ? "btn-primary px-3 py-2" : "btn-secondary px-3 py-2"} onClick={() => setActiveTab(tab.key)}>{tab.label}</button>)}</div>
        {loading && <div className="space-y-5"><AIGenerationLoader /><LoadingSkeleton /></div>}
        {!loading && <div className="space-y-5">
           {activeTab === "content" && <GeneratedContent contents={generatedContent} />}
          {activeTab === "audience" && <AudienceResults contents={generatedContent} form={form} />}
          {activeTab === "visuals" && <GeneratedImages images={generatedImages} productImage={form.productImage} loading={imageLoading} />}
          <ProductFacts form={form} />
          {activeTab !== "visuals" && <GeneratedImages images={generatedImages} productImage={form.productImage} loading={imageLoading} />}
          <PublishPanel accounts={connectedAccounts} hasContent={hasContent} selectedAccountIds={selectedAccountIds} onToggleAccount={toggleAccount} onPublishNow={publishNow} onSchedule={schedulePost} onOpenScheduler={openScheduler} scheduleAt={scheduleAt} onScheduleAtChange={setScheduleAt} loading={publishLoading} message={publishMessage} />
        </div>}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><button className="btn-secondary" type="button" onClick={copyContent} disabled={!hasContent}>{copied ? <CheckCircle2 size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy"}</button><button className="btn-secondary" type="button" onClick={() => downloadGeneratedContent(generatedContent)} disabled={!hasContent}><Download size={16} /> Download</button><button className="btn-secondary" type="button" onClick={runGenerator} disabled={loading}><RefreshCw size={16} /> Regenerate</button><button className="btn-primary" type="button" onClick={createCampaignFromContent} disabled={!hasContent || campaignMessage === "Saving campaign..."}><Save size={16} /> Create Campaign</button></div>
        {campaignMessage && <p className="mt-3 rounded-xl border border-fuchsia-300/20 bg-fuchsia-400/10 p-3 text-sm text-fuchsia-100">{campaignMessage}</p>}
      </GlassCard>
    </div>
  </>;
}

function SectionTitle({ icon, title }) { return <div className="flex items-center gap-2 border-b border-white/10 pb-2 text-sm font-bold text-white"><span className="text-fuchsia-200">{icon}</span>{title}</div>; }
function PackageIcon() { return <span className="grid h-6 w-6 place-items-center rounded-lg border border-fuchsia-300/20 bg-fuchsia-400/10 text-xs">P</span>; }
function ChoiceGroup({ label, items, values, onToggle }) { return <div><div className="mb-2 flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-300">{label}</p><span className="text-xs text-slate-500">{values.length} selected</span></div><div className="flex flex-wrap gap-2">{items.map((item) => <button key={item} type="button" onClick={() => onToggle(item)} className={values.includes(item) ? "btn-primary px-3 py-2" : "btn-secondary px-3 py-2"}>{item}</button>)}</div></div>; }
function CustomEntry({ value, placeholder, onChange, onAdd }) { return <div className="flex gap-2"><input className="field" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); onAdd(); } }} /><button type="button" className="btn-secondary px-3" onClick={onAdd} aria-label={`Add ${placeholder}`}><Plus size={16} /></button></div>; }
function SelectedValues({ values, onRemove }) { if (!values.length) return null; return <div className="flex flex-wrap gap-2">{values.map((value) => <button key={value} type="button" onClick={() => onRemove(value)} className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/25 bg-fuchsia-400/10 px-3 py-1.5 text-xs font-semibold text-fuchsia-100" aria-label={`Remove ${value}`}>{value}<X size={13} /></button>)}</div>; }
function Segmented({ label, items, value, onChange }) { return <div><p className="mb-2 text-sm font-semibold text-slate-300">{label}</p><div className="grid gap-2 sm:grid-cols-4">{items.map((item) => <button key={item} type="button" onClick={() => onChange(item)} className={value === item ? "btn-primary px-3 py-2" : "btn-secondary px-3 py-2"}>{item}</button>)}</div></div>; }
function MultiSegmented({ label, items, values, onChange }) { return <div><div className="mb-2 flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-300">{label}</p><span className="text-xs text-slate-500">{values.length} selected</span></div><div className="grid gap-2 sm:grid-cols-2">{items.map((item) => <button key={item} type="button" onClick={() => onChange(item)} className={values.includes(item) ? "btn-primary px-3 py-2" : "btn-secondary px-3 py-2"}>{item}</button>)}</div></div>; }
function Toggle({ label, checked, onChange }) { return <button type="button" onClick={onChange} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-4"><span className="text-sm font-semibold text-slate-200">{label}</span><span className={`relative h-7 w-12 rounded-full transition ${checked ? "bg-fuchsia-500" : "bg-slate-700"}`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${checked ? "left-6" : "left-1"}`} /></span></button>; }

function GeneratedContent({ contents }) {
  if (!contents.length) return <div className="min-h-80 rounded-2xl border border-white/10 bg-slate-950/30 p-5 text-sm leading-7 text-slate-400"><p>Generated caption, hashtags, description, CTA, and marketing suggestions will appear here.</p></div>;
  return <div className="space-y-4">{contents.map((content) => <article key={content.id || content.platform} className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/30 p-5"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-white">{content.platform}</p><span className="rounded-full border border-fuchsia-300/20 bg-fuchsia-400/10 px-3 py-1 text-xs text-fuchsia-100">Saved to DB</span></div><FieldOutput label="Caption" value={content.caption} /><FieldOutput label="Hashtags" value={content.hashtags.join(" ")} icon={<Hash size={15} />} /><FieldOutput label="Call To Action" value={content.callToAction} /><div className="grid gap-3 md:grid-cols-2"><InfoBlock title="Marketing Description" text={content.productDescription} /><InfoBlock title="Marketing Headline" text={content.campaignHeadline} /><InfoBlock title="Campaign Idea" text={content.campaignIdea} /><InfoBlock title="Marketing Suggestion" text={content.marketingStrategy} /></div></article>)}</div>;
}
function FieldOutput({ label, value, icon }) { return <section><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-fuchsia-300"><LockKeyhole size={14} /> <span>{label}</span>{icon && <span className="text-fuchsia-200">{icon}</span>}<span className="ml-auto normal-case tracking-normal text-slate-500">AI-generated</span></div><textarea className="field min-h-24 resize-y cursor-default border-fuchsia-300/15 bg-fuchsia-400/[0.04] leading-7" value={value || ""} readOnly aria-readonly="true" /></section>; }
function AudienceResults({ contents, form }) { const content = contents[0]; return <section className="rounded-2xl border border-white/10 bg-slate-950/30 p-5"><p className="text-sm font-bold text-white">Target Audience Analysis</p><p className="mt-1 text-xs text-slate-400">AI-generated recommendation from the submitted product and audience details, not verified market statistics.</p>{content ? <div className="mt-4 grid gap-3 md:grid-cols-2"><InfoBlock title="Selected Audience" text={`${form.audienceAgeMin}-${form.audienceAgeMax}; ${form.gender}; ${(form.interests || []).join(", ") || "Interests not provided"}`} /><InfoBlock title="Audience Message" text={content.audienceMessage} /><InfoBlock title="Marketing Strategy" text={content.marketingStrategy} /><InfoBlock title="Suggested Post" text={content.suggestedPost} /></div> : <p className="mt-4 rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">Generate content to analyze your target audience.</p>}</section>; }
function ProductFacts({ form }) { return <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><p className="mb-3 text-sm font-bold text-white">Submitted Shoe Details</p><div className="grid gap-3 sm:grid-cols-2"><InfoBlock title="Product" text={form.productName || "Not provided"} /><InfoBlock title="Category" text="Shoes" /><InfoBlock title="Colors" text={form.colors.length ? form.colors.join(", ") : "Not provided"} /><InfoBlock title="Shoe sizes" text={form.sizes.length ? form.sizes.join(", ") : "Not provided"} /><InfoBlock title="Audience" text={`${form.audienceAgeMin}-${form.audienceAgeMax}; ${form.gender}`} /></div></section>; }
function InfoBlock({ title, text }) { return <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-fuchsia-300">{title}</p><p className="whitespace-pre-line text-sm leading-6 text-slate-300">{text || "Not provided"}</p></section>; }
function GeneratedImages({ images, productImage, loading }) { return <section className="rounded-2xl border border-white/10 bg-slate-950/30 p-5"><div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-sm font-bold text-white">Promotional Images</p><p className="mt-1 text-xs text-slate-400">Generated by the existing Pollinations workflow. Your uploaded product image is shown separately.</p></div><ImageIcon size={18} className="text-fuchsia-200" /></div>{loading && <div className="flex items-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Generating promotional image...</div>}{!loading && !images.length && <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">Enable promotional image generation and generate content to create a visual.</p>}{!loading && images.length > 0 && <div className="grid gap-4 sm:grid-cols-2">{images.map((image) => <article key={image.id || image.platform} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]"><img src={image.imageUrl} alt={`${image.productName} promotional visual`} className="aspect-square w-full object-cover" /><div className="flex items-center justify-between gap-3 p-4"><div><p className="text-sm font-semibold text-white">{image.platform}</p><p className="text-xs text-slate-400">Pollinations output</p></div><button type="button" className="btn-secondary px-3 py-2" onClick={() => downloadGeneratedImage(image)}><Download size={15} /> Download</button></div></article>)}</div>}{productImage && <div className="mt-4 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/5 p-3"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-fuchsia-300">Your uploaded product image</p><img src={productImage} alt="Customer product" className="max-h-64 w-full rounded-xl object-contain bg-slate-950/40" /></div>}</section>; }

function PublishPanel({ accounts, hasContent, selectedAccountIds, onToggleAccount, onPublishNow, onSchedule, onOpenScheduler, scheduleAt, onScheduleAtChange, loading, message }) { const platformsList = [{ key: "twitter", label: "X" }, { key: "instagram", label: "Instagram" }, { key: "facebook", label: "Facebook" }, { key: "linkedin", label: "LinkedIn" }]; const accountByPlatform = Object.fromEntries(accounts.map((account) => [account.platform, account])); return <section className="rounded-2xl border border-white/10 bg-slate-950/30 p-5"><div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-sm font-bold text-white">Publish To</p><p className="text-xs text-slate-400">Only connected accounts can be selected.</p></div><Send size={18} className="text-fuchsia-200" /></div><div className="grid gap-3 sm:grid-cols-2">{platformsList.map((platform) => { const account = accountByPlatform[platform.key]; const connected = Boolean(account); const selected = selectedAccountIds.includes(account?._id); return <button key={platform.key} type="button" disabled={!connected || !hasContent} onClick={() => connected && onToggleAccount(account._id)} className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${selected ? "border-fuchsia-300/50 bg-fuchsia-400/15" : "border-white/10 bg-white/[0.04] hover:bg-white/[0.08]"} ${!connected || !hasContent ? "opacity-60" : ""}`}><span><span className="block text-sm font-semibold text-white">{platform.label}</span><span className="mt-1 block text-xs text-slate-400">{connected ? `@${account.username || account.displayName}` : `Connect ${platform.label} first`}</span></span>{connected ? <CheckCircle2 size={18} className="text-emerald-200" /> : <Link2 size={18} className="text-slate-500" />}</button>; })}</div><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><input className="field" type="datetime-local" value={scheduleAt} onChange={(event) => onScheduleAtChange(event.target.value)} disabled={!hasContent} /><button className="btn-secondary" type="button" onClick={onSchedule} disabled={!hasContent || loading}>{loading ? <Loader2 size={16} className="animate-spin" /> : <CalendarClock size={16} />} Schedule</button><button className="btn-secondary" type="button" onClick={onOpenScheduler} disabled={!hasContent || loading}><CalendarClock size={16} /> Open Scheduler</button><button className="btn-primary" type="button" onClick={onPublishNow} disabled={!hasContent || loading}>{loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Publish Now</button></div>{message && <p className="mt-4 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10 p-3 text-sm font-semibold text-fuchsia-100">{message}</p>}</section>; }
