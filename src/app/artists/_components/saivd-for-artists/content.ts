// ─────────────────────────────────────────────────────────────────────────────
// ALL THE WORDS ON THE ARTIST PAGES LIVE HERE.
//
// To change any text: edit the words between the quotes, save, and the pages
// update. Words in {curly braces} are filled in automatically (an artist's
// name, a date, a price). Keep the braces; move them around freely.
//
// Copy rules (from the brand guidelines and the claims bible):
// - Say "registered" for what Saivd records. Say "unaltered" or "verified unaltered" only
//   about a file Saivd has checked against the registered file (the clip Saivd serves).
//   Never "original", "protected", "authentic" or "verified original".
//   Saivd records who registered a piece and when. It doesn't prove who made it.
// - A failed check means "not a Saivd-registered copy", never "fake".
// - Sentence case, short sentences, no exclamation marks, no emoji.
// ─────────────────────────────────────────────────────────────────────────────

export const content = {
  // Shown at the very top while these pages use sample data. Set to false to hide.
  showMockBanner: true,
  mockBanner: "Mockup · sample data · licensing and reports are not live yet",

  nav: {
    discover: "Discover",
    dashboard: "Studio",
    library: "Library",
    libraryHref: "https://viewer.saivd.io/artists/videos",
    profileHref: "https://viewer.saivd.io/artists/profile",
    preferences: "Preferences",
    sendToLibrary: "Send to Library",
    sendToLibraryHint: "Then paste it in your Library under Add from Studio.",
    sendToLibrarySealing: "Sealing in progress. You can send it to Library when it's done.",
    sendToLibraryFailed: "Sealing didn't finish. Bind this file again.",
    profile: "Profile",
    settings: "Settings",
    startBinding: "Start binding",
    register: "Register a clip",
    homeLabel: "Saivd for Artists home",
    accountMenu: "Account menu",
    logOut: "Log out",
  },

  footer: {
    tagline: "Trace it. Trust it.",
    scope: "Saivd records who registered a piece and when. It doesn't decide who made it, or whether what it shows is true.",
    legal: "© 2026 Saivd Inc.",
  },

  // Formats used everywhere a date is shown.
  dates: {
    timeZone: "America/Los_Angeles",
    timeZoneLabel: "PT",
  },

  // ── 1. Work page ───────────────────────────────────────────────────────────
  work: {
    breadcrumbHome: "Discover",
    registeredBy: "Registered by {artist}",
    registeredOn: "{date} · {time} {tz}",
    play: "Play {title}",
    copyLink: "Copy link",
    copied: "Link copied",
    licenseLink: "License this clip",
    seeAll: "See all work by {artist}",
    recordEyebrow: "Registration record",
    recordRegisteredBy: "Registered by",
    recordRegisteredOn: "Registered on",
    recordFile: "File",
    recordId: "Record ID",
    recordScope: "What you're watching is exactly what {first} registered. Nothing in it has been changed.",
    findOn: "Find {first} on",
    reportLink: "Seen this clip somewhere else? Report a copy",
    reportTitle: "Report a copy",
    reportUrl: "Link to the copy",
    reportWhere: "Where you saw it",
    reportWhereOptions: ["TikTok", "Instagram", "YouTube", "X", "Facebook", "Somewhere else"],
    reportNote: "Anything else (optional)",
    reportSend: "Send report",
    reportCancel: "Cancel",
    reportSent: "Thanks. {artist} will see your report in their studio.",
    moreFrom: "More from {artist}",
    previewOnly: "Preview: this doesn't send anything yet.",

    // Reshare: ID-checked members add another artist's registered clip to their own page.
    // Share: anyone sees the button. Non-members are asked to make a free member account
    // (watch and share only, no registering work), with a one-time ID check.
    reshareAs: "Preview as",
    reshareAsVisitor: "Visitor",
    reshareAsMember: "Member",
    shareButton: "Share",
    reshareButton: "Share to my page",
    reshared: "Shared to your page",
    reshareHow: "Your page links to this exact registered clip. Nothing is copied, so the stamp, the credit and licensing stay with {artist}.",
    shareGateTitle: "Share {artist}'s clip with a free account.",
    shareGateBody: "A member account is free. It's for watching and sharing, not registering. All it asks is a one-time ID check, so every share has a real person behind it.",
    shareGateJoin: "Create free account",
    shareGateSignIn: "Sign in",
    shareGateArtist: "Want to register your own work? Join as an artist",
    reshareOwn: "This is your clip. ID-checked members can reshare it to their pages, with your name on it.",
    reshareOff: "{artist} hasn't turned on resharing for this clip.",
    yourPage: "See your page",
    resharePreview: "Preview: accounts, ID checks and sharing aren't live yet.",
  },

  // The verification window the Saivd player opens over the clip: on a QR scan, or when a viewer taps the stamp.
  verify: {
    label: "Verified unaltered",
    registeredBy: "Registered by {artist}",
    when: "{date} · {time} {tz}",
    note: "This is the clip {first} registered, unchanged since. A copy you saw somewhere else hasn't been checked.",
    follow: "Follow the thread",
    artistLink: "See all of {first}'s work",
    explore: "Explore Saivd for Artists",
    hide: "Hide verification",
    show: "Show Saivd verification",
    missTitle: "This code doesn't match a clip registered here.",
    missNote: "The clip you saw isn't linked to a Saivd registration. {artist}'s registered work is on their page.",
    playerNote: "Watching in the Saivd player",
    // The credit line: a newspaper-style credit inside the player, under the clip. Tapping it opens the window.
    creditVideo: "Video: {artist}",
    creditPhoto: "Photo: {artist}",
    creditSource: "Saivd",
    creditMore: "Details",
    rightsLabel: "Rights",
    rights: "© {year} {holder}",
    rightsNote: "As stated by {first} when registering. Saivd records who registered this clip and when. It doesn't check who holds the rights.",
    licenseLink: "Ask to license this clip",
  },

  // Subscribe: anyone can watch without an account. Subscribing asks for a free account (email only).
  subscribe: {
    button: "Subscribe",
    buttonTo: "Subscribe to {first}",
    on: "Subscribed",
    gateTitle: "Get {first}'s new clips first.",
    gateBody: "Watching is open to everyone. To subscribe, make a free account. It only needs your email.",
    join: "Create free account",
    notNow: "Not now",
    done: "{first}'s new clips will show at the top of Discover.",
    previewOnly: "Preview: accounts and subscriptions aren't live yet.",
  },

  // ── 2. Artist page ─────────────────────────────────────────────────────────
  artist: {
    share: "Share profile",
    copied: "Profile link copied",
    stats: "{count} clips registered · on Saivd since {since}",
    statClips: "Clips registered",
    statSince: "On Saivd since",
    workEyebrow: "Registered work",
    aboutLink: "Read {first}'s full bio",
    aboutEyebrow: "About {first}",
    aboutNote: "In {first}'s own words. Saivd doesn't check what's written here.",
    workCardDate: "Registered {date}",
    empty: "No registered work yet.",

    // Shown on every artist page, under the profile.
    standing: "Every clip here is bound to {name}.",

    // Identity mark: separate from the stamp, which only means a clip was registered.
    idChecked: "ID checked",
    idNote: "Saivd checked that a real person holds this account. The photo was taken live at sign-up and matched to that check. It doesn't confirm who made each clip.",
    idPreview: "Preview: ID checks aren't live yet.",

    resharedEyebrow: "Reshared by {first}",
    resharedNote: "These clips are registered to other artists. Credit and licensing stay with them.",

    // Shown at the top when a viewer arrives by scanning a clip's Saivd QR code.
    scanEyebrow: "Saivd verification",
    scanTitle: "This code matches a clip registered by {artist}.",
    scanClip: "Clip",
    scanWatch: "Watch the registered clip",
    scanNote: "The clip on this page is unaltered since it was registered. The copy you saw elsewhere hasn't been checked: platforms re-encode what's posted, so compare it with this one.",
    scanMissTitle: "This code doesn't match a clip registered here.",
    scanMissNote: "The clip you saw isn't linked to a Saivd registration on this page. The artist's registered work is below.",
  },

  // ── 3. Upload and receipt ──────────────────────────────────────────────────
  register: {
    eyebrow: "Bind your work",
    title: "Bind it before you post it.",
    intro: "Your name and the date, locked to this exact file.",
    steps: ["Choose a file", "Add details", "Register"],
    dropTitle: "Drop a video or still image here",
    dropHint: "Register the exact file you'll publish. An edited or re-encoded version won't match the record.",
    chooseFile: "Choose a file",
    useSample: "Use a sample clip",
    fieldTitle: "Title",
    fieldDescription: "Description (optional)",
    fieldCategory: "Category",
    fieldCategoryHint: "What kind of content this is. Used on Discover.",
    fieldCategoryPlaceholder: "Choose a category",
    licensing: "Offer this clip for licensing",
    licensingHint: "Optional. Leave it off to just register and share. If it's on, Pro and Enterprise accounts can request a license, and nothing is charged until you accept.",
    back: "Back",
    next: "Continue",
    reviewTitle: "Check it, then register",
    reviewFile: "File",
    reviewLicensing: "License requests",
    reshare: "Let members reshare this clip",
    reshareHint: "ID-checked members can add it to their page. It stays linked to your record, with your name on it.",
    reviewReshare: "Reshares",
    yes: "On",
    no: "Off",
    reviewNote: "Registering adds a record of your account, this file and the time. It can't be changed later, so check the title and file first.",
    bindConfirmTitle: "Bind permanently?",
    bindConfirmBody:
      "Binding seals this title, caption, location and date into the file, with your account and the time. None of it can be edited later, and the file can't be replaced. To change anything, you'd bind a new copy, which starts fresh: links, shares and licenses made for this one don't carry over.",
    bindConfirmBack: "Go back and check",
    bindConfirmAction: "Bind permanently",
    // Rights: who the artist says holds the rights. Shown in the player's Rights line as their statement.
    fieldRights: "Rights holder",
    rightsHint: "Usually you. If a company or someone else holds the rights, name them. This shows under your clip as your statement.",
    reviewRights: "Rights holder",
    // The artist ticks this themselves.
    rightsStatement: "I hold the rights to this image/video, or I have permission from whoever does to bind it here.",
    rightsStatementNeeded: "Tick the statement to register.",
    registerButton: "Register this clip",
    registering: "Registering…",
    storageCheckFailed: "We couldn't check your storage.",
    storageCheckRetry: "Try again",

    // One-time ID check before the first registration. Not live: no vendor or owner yet.
    idEyebrow: "One-time ID check",
    idTitle: "First, confirm it's you.",
    idBody: "Saivd checks your ID once, the first time you register. It's what ties every clip you bind to a real person.",
    idStageName: "Your artist name is what people see. It doesn't have to match your ID.",
    idStart: "Start ID check",
    idChecking: "Checking…",
    idPreview: "Preview: no ID is collected here, and ID checks aren't live yet.",

    // Profile photo, right after the ID check. A live selfie, the same standard for everyone:
    // camera only, no uploads, framed like a passport photo, matched to the ID check.
    photoEyebrow: "Your photo",
    photoTitle: "Now, a selfie.",
    photoBody: "Everyone on Saivd has the same kind of photo: taken live, facing the camera, framed like a passport photo. It's on your artist page and next to every clip you register, and Saivd matches it to your ID check.",
    photoRules: ["Face the camera, eyes open", "Head and shoulders, with a little space above your head", "Plain background, even light", "No filters, sunglasses or anything covering your face", "Just you"],
    photoCameraOnly: "Camera only. Uploads aren't accepted, so every photo here is taken the same way.",
    photoStart: "Take selfie",
    photoMatching: "Checking framing and matching to your ID check…",
    photoMatched: "Framed right and matched to your ID check.",
    photoRetake: "Retake",
    photoContinue: "Use this photo",
    photoPreview: "Preview: the camera doesn't open here, and photo matching isn't live yet.",
  },

  receipt: {
    eyebrow: "Registration receipt",
    title: "It's bound.",
    line: "Registered by you on {date} at {time} {tz}.",
    shareEyebrow: "Share it",
    shareIntro: "Post this link with your clip. Anyone who opens it sees that you registered it, and when.",
    copy: "Copy",
    copied: "Copied",
    qrLabel: "Scanning opens your artist page with this clip's record",
    viewWork: "View work page",
    download: "Download receipt",
    another: "Bind another",
    originalFile: "Original file: {name} · {type} · {size}",
    dashboard: "Go to Studio",
    keepFile: "Keep the file you registered. Saivd checks are exact, so an edited or re-encoded copy won't match this record.",
  },

  // ── 4. Studio (formerly Dashboard) ─────────────────────────────────────────
  // The licensing page. Opened from "License this clip" on a work page, only for clips the artist offers.
  license: {
    eyebrow: "License this clip",
    back: "Back to the clip",
    closed: "{artist} isn't offering this clip for licensing.",
    previewAs: "Preview as",
    asVisitor: "Visitor",
    asMember: "Signed in",
    gateTitle: "Create a free account to request a license.",
    gateBody: "Anyone can watch registered clips and see their records. To ask {artist} for a license, sign up first. It's free.",
    gateJoin: "Create free account",
    gateSignIn: "Sign in",
    intro: "Pick how you'll use it. {artist} reviews every request.",
    button: "Request a license · {price}",
    formTitle: "Your request",
    name: "Your name",
    company: "Company",
    use: "Where it will run",
    ack: "I understand this is a request, not a license. I can't use the clip until {artist} accepts and the fee is paid.",
    send: "Send request",
    sent: "Request sent to {artist}. Nothing is charged until they accept.",
    previewOnly: "Preview: sign-up and requests aren't connected yet.",
  },
  // The registration certificate: work page, scanned artist page and receipt.
  certificate: {
    eyebrow: "Saivd registration record",
    badge: "Registered",
    // Work page and QR scan: the clip Saivd serves, checked against the registered file.
    verifiedEyebrow: "Saivd verification",
    verifiedBadge: "Verified unaltered",
    verifiedStatement: "Registered by {artist} on {date}. Unaltered since.",
    registeredStatement: "Registered by {artist} on {date}.",
    details: "Record details",
    registeredAt: "Registered at",
    check: "Check",
    checkValue: "Pixel-exact match",
    registeredBy: "Registered by",
    file: "File",
    recordId: "Record ID",
    clip: "Clip",
  },
  // Posting a registered clip to the artist's own social accounts.
  channels: {
    eyebrow: "Post to your channels",
    intro: "Post this clip to your accounts from here. Each caption carries the clip's Saivd link, so viewers can find the record.",
    caption: "Caption",
    captionDefault: "{title}\nRegistered on Saivd: {link}",
    connect: "Connect",
    connected: "Connected",
    notConnected: "Not connected",
    post: "Post to {count} channels",
    postOne: "Post to 1 channel",
    pickOne: "Pick at least one channel",
    posted: "Posted to {list}.",
    reencode: "Platforms re-encode what you post, so the copy there won't match the registered file. The link in the caption is what leads people back to this record.",
    previewOnly: "Preview: nothing is posted, and accounts aren't connected yet.",
    dashEyebrow: "Your channels",
    dashTitle: "Post from here, keep the record here.",
    dashIntro: "Connect your accounts once. Then post any registered clip to all of them, with its record link in the caption.",
    postsCount: "{count} clips posted",
    postClip: "Post to channels",
  },
  // The takedown kit, opened from a copy report on the dashboard. The artist reviews, signs
  // and sends the notice themselves; Saivd never sends it for them.
  takedown: {
    open: "Prepare takedown notice",
    eyebrow: "Takedown kit",
    intro: "A ready notice for {platform}, with your Saivd record attached. You review it, sign it and send it yourself.",
    notice: "To: {platform} copyright team\nSubject: Copyright takedown request\n\nI'm {artist}. A copy of my clip \"{title}\" was posted without my permission here:\n[paste the link to the copy]\n\nI registered the file on Saivd on {date} at {time} {tz}. The record is here: {link} (record {recordId}).\n\nPlease remove the copy.\n\n{artist}",
    copy: "Copy notice",
    copied: "Notice copied",
    sendTo: "Send it through {platform}'s copyright form. The form asks you to confirm the work is yours and to sign. Those statements are yours to make.",
    evidence: "Your Saivd record is evidence of who registered this file and when. {platform} decides whether to take the copy down.",
    previewOnly: "Preview: nothing is sent from here.",
  },
  dashboard: {
    eyebrow: "Binding Studio",
    title: "Watermark, bind and store your originals.",
    titleLine1: "Watermark, bind and",
    titleLine2: "store your originals.",
    titleLine1Desktop: "Watermark, bind and store",
    titleLine2Desktop: "your originals.",
    searchPlaceholder: "Search your work",
    downloadSealedCopy: "Download sealed",
    downloadOriginalNotSealed: "Download original (not sealed)",
    downloadOriginalNote:
      "The original isn't sealed. Copies of it won't verify with Saivd. Share the sealed copy instead.",
    originalFileMeta: "Original file: {detail}",
    deleteThisWork: "Delete this work",
    deleteThisWorkTitle: "Delete this work?",
    deleteVideoConfirm:
      "This removes the work from Studio, including its original and sealed files, and cancels any unused Send to Library link. A copy already in your Library stays there; remove it from Library separately.",
    deleteImageConfirm:
      "This removes the work from Studio and cancels any unused Send to Library link. A copy already in your Library stays there; remove it from Library separately.",
    deletingWork: "Deleting…",
    deleteWorkFailed: "Could not delete this work.",
    openWorkPageTip: "See this work's own page: its seal date, details and the original file.",
    downloadSealedTip:
      "Save the sealed copy. This is the one to post or send, because it verifies with Saivd.",
    downloading: "Downloading…",
    viewLibrary: "View library",
    onProfileToggle: "Add to Library",
    statClips: "Clips registered",
    statRequests: "Open license requests",
    statReports: "New copy reports",
    tabs: { all: "All", upload: "Uploads", license: "License requests", report: "Copy reports" },
    kind: { upload: "Registered", license: "License request", report: "Copy report" },
    review: "Review",
    close: "Close",
    accept: "Accept · {price}",
    decline: "Decline",
    openCopy: "Open the copy",
    markHandled: "Mark as handled",
    viewWork: "View work page",
    empty: "Nothing here yet.",
    previewOnly: "Preview: requests and reports are sample data, and these buttons don't send anything yet.",
  },

  editProfile: {
    eyebrow: "Profile",
    title: "Edit profile",
    intro: "Update your name, photo, bio and links.",
    cancel: "Cancel",
    email: "Email",
    emailHint: "Email cannot be changed.",
    displayName: "Display name",
    displayNamePlaceholder: "Your display name",
    photo: "Profile photo",
    photoHint: "JPEG, PNG, WebP or GIF. Max 50 KB.",
    changePhoto: "Change photo",
    uploadPhoto: "Upload photo",
    removePhoto: "Remove photo",
    logo: "Creator logo",
    logoHint: "Shown on the QR flip overlay. Defaults to the Saivd logo until you upload your own.",
    logoFileHint: "JPEG, PNG, WebP or GIF. Max 50 KB.",
    changeLogo: "Change logo",
    uploadLogo: "Upload logo",
    resetLogo: "Reset to Saivd logo",
    bio: "Bio",
    bioPlaceholder: "A short bio about you",
    bioCount: "{count} / {max} characters",
    socialTitle: "Social and links",
    twitter: "Twitter / X URL",
    instagram: "Instagram URL",
    facebook: "Facebook URL",
    youtube: "YouTube URL",
    tiktok: "TikTok URL",
    website: "Website URL",
    save: "Save changes",
    saving: "Saving…",
    loading: "Loading profile…",
  },

  // ── 5. Discovery hub ───────────────────────────────────────────────────────
  discover: {
    eyebrow: "Saivd for Artists",
    title: "Every clip here",
    titleHighlight: "has a name on it.",
    intro: "Clips from working artists, each bound to the person who registered it. Watch them here, and share them with the credit attached.",
    latestTitle: "Latest clips",
    subsTitle: "From artists you subscribe to",
    artistsTitle: "Artists",
    noClips: "No clips match that.",
    forArtists: "For artists",
    search: "Search clips and artists",
    all: "All",
    filterByCategory: "Filter by category",
    sortLabel: "Sort",
    sortWatermarked: "Most recently watermarked",
    sortRegistered: "Most recently registered",
    clips: "{count} clips",
    latest: "Latest: {title}",
    empty: "No artists match that.",
    joinTitle: "Bind your work to your name.",
    joinHighlight: "Start with one clip.",
    joinBody: "Register a clip, get the Saivd stamp, and post it everywhere with a link back to you.",
    joinCta: "Join as an artist",
    stampLabel: "Verified unaltered",
    stampNote: "Look for the stamp. It means the artist registered the clip on Saivd, and when you play it here Saivd checks it hasn't been altered since.",
    // Roadmap, not live: licensing by API is an open question with the core team.
    reachEyebrow: "Coming soon",
    reachTitle: "Your work doesn't sit here.",
    reachHighlight: "It travels, with your name on it.",
    reachBody: "Publishers, platforms and AI tools will license bound work straight from Saivd for Artists. You set the terms. You get paid.",
    reachShare: "Share your Saivd link. Every view points back to you, and back to Saivd for Artists.",
  },
};

// Fills {placeholders} in a line of copy: fill("Hi {name}", { name: "Dana" }) → "Hi Dana"
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}
