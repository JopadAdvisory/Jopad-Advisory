/*
 * Solutions page content (solutions.html). The build turns this into HTML.
 *
 * To launch a practice area:
 *   1. set its `status` to "available"
 *   2. add a `detail` block (copy the one under Regulator Engagement &
 *      Investigations and change the text)
 * It then gets the full layout instead of the "In Development" card, and is
 * listed as "Fully Developed" in the hero. Practice areas without a detail
 * block show the "In Development" card.
 *
 * Industry icons: landmark, scale, building, shield, gavel, fileSearch
 * (defined in build/solutions.js).
 */
module.exports = {
  solutions: [
    {
      slug: "licensing-market-entry",
      title: "Licensing & Market Entry",
      summary: "Structured licensing support, market entry planning, submissions, and launch readiness for regulated operations.",
      status: "expanding",
    },
    {
      slug: "regulatory-compliance-systems",
      title: "Regulatory Compliance Systems",
      summary: "Compliance structures, reporting discipline, control frameworks, and practical oversight support for ongoing operations.",
      status: "expanding",
    },
    {
      slug: "governance-risk-controls",
      title: "Governance, Risk & Controls",
      summary: "Decision frameworks, governance structures, risk visibility, and defensible internal control support.",
      status: "expanding",
    },
    {
      slug: "commercial-structuring-contracts",
      title: "Commercial Structuring & Contracts",
      summary: "Contract strategy, transaction support, commercial alignment, and practical risk allocation for business growth.",
      status: "expanding",
    },
    {
      slug: "regulator-engagement-investigations",
      title: "Regulator Engagement & Investigations",
      summary: "Clear regulatory responses, inspection readiness, issue management, and disciplined support under scrutiny.",
      status: "available",
      detail: {
        lead: "Clear regulatory responses, inspection readiness, issue management, and disciplined support under scrutiny. Verification-led work built to withstand review by regulators, counterparties, and courts.",
        sub: "Every engagement follows a defined method: careful scoping, lawful retrieval, corroboration against source, and structured reporting suitable for decision-making at board, counsel, and regulator level.",
        problems: [
          "Uncertainty about the status, history, or authenticity of court proceedings.",
          "Difficulty retrieving official records from regulators or government agencies.",
          "Exposure to decisions made on incomplete or unverified information.",
          "Cross-jurisdictional matters requiring coordinated, on-ground verification.",
          "Regulatory correspondence, inspections, or enquiries requiring disciplined response.",
        ],
        audiences: [
          "Financial institutions and lenders conducting due diligence.",
          "Corporate legal and compliance teams.",
          "International counsel with matters in Nigerian jurisdictions.",
          "Investors, acquirers, and transaction advisors.",
          "Boards responding to regulatory correspondence or investigations.",
        ],
        industries: [
          { name: "Financial Services", icon: "landmark" },
          { name: "Legal & Advisory", icon: "scale" },
          { name: "Corporate & M&A", icon: "building" },
          { name: "Insurance & Risk", icon: "shield" },
          { name: "Public Sector", icon: "gavel" },
          { name: "Regulated Industries", icon: "fileSearch" },
        ],
        servicesTitle: "Two disciplined verification services.",
        services: [
          {
            title: "Court Case File Verification",
            purpose: "Assist clients who require inspection, verification, retrieval, and reporting on court case files located anywhere in Nigeria.",
            overview: "Court records are the primary evidentiary source for litigation history, judgment status, encumbrances, and disputes. Where accuracy matters — due diligence, transaction closing, enforcement, or defensive strategy — verified case file information is essential.",
            who: [
              "Lenders and banks confirming litigation history for credit or enforcement decisions.",
              "Acquirers and investors performing legal due diligence.",
              "External counsel requiring verified filings from distant jurisdictions.",
              "Corporate legal teams tracking active or historical proceedings.",
            ],
            process: [
              "Instruction scoping and objective definition.",
              "Identification of relevant court(s) and registry protocols.",
              "On-ground inspection and retrieval of certified records.",
              "Cross-checking against filings, orders, and judgment history.",
              "Structured written report with source references.",
            ],
            deliverables: [
              "Certified True Copies where obtainable.",
              "Structured verification report with findings and observations.",
              "Timeline of relevant proceedings and status.",
              "Advisory memo on implications where instructed.",
            ],
          },
          {
            title: "Regulatory Records Verification",
            purpose: "Assist clients requiring lawful retrieval, verification, and reporting on records maintained by government agencies and regulators.",
            overview: "Regulatory records — corporate filings, licensing status, sanctions history, and agency communications — inform trust, transaction certainty, and compliance decisions. Verified extracts from the source of record are treated with disciplined chain-of-custody.",
            who: [
              "Financial institutions performing KYC or enhanced due diligence.",
              "Legal advisors validating counterparties in commercial transactions.",
              "Investors verifying regulatory standing prior to funding.",
              "Compliance teams reconciling record discrepancies.",
            ],
            process: [
              "Engagement briefing and lawful basis confirmation.",
              "Mapping of the applicable regulator or agency.",
              "Formal request, retrieval, and authentication of records.",
              "Verification against corroborating sources.",
              "Structured reporting with supporting extracts.",
            ],
            deliverables: [
              "Certified extracts or agency-issued confirmations.",
              "Written verification report with findings.",
              "Discrepancy analysis, where applicable.",
              "Advisory notes on regulatory implications.",
            ],
          },
        ],
      },
    },
    {
      slug: "data-protection-digital-trust",
      title: "Data Protection & Digital Trust",
      summary: "Privacy governance, digital risk support, vendor controls, and defensible data protection frameworks.",
      status: "expanding",
    },
  ],

  timeline: [
    { label: "Consultation", detail: "Initial briefing, objectives, and scope alignment." },
    { label: "Scoping", detail: "Defined instructions, jurisdictions, and lawful basis." },
    { label: "Investigation", detail: "On-ground inquiry and record retrieval." },
    { label: "Verification", detail: "Corroboration against source and cross-reference." },
    { label: "Reporting", detail: "Structured written findings with source references." },
    { label: "Client Delivery", detail: "Secure handover and follow-up advisory." },
  ],

  why: [
    { title: "Regulatory expertise", body: "35+ years across gaming, financial services, and public governance — regulatory nuance is instinctive, not researched." },
    { title: "Practical legal insight", body: "Advice is calibrated to timing, exposure, and stakeholder expectations — not academic exercise." },
    { title: "Confidential handling", body: "Engagements are managed with restraint. Information is protected, movement is deliberate, and disclosure is controlled." },
    { title: "Nationwide capability", body: "Retrieval, verification, and on-ground coordination across Nigerian jurisdictions, executed with local discipline." },
    { title: "Structured reporting", body: "Deliverables are written for boards, counsel, and regulators — clear, sourced, and defensible under review." },
    { title: "Professional judgment", body: "Every recommendation reflects considered assessment of legal reality, business objectives, and risk posture." },
  ],

  faqs: [
    { q: "How does an engagement begin?", a: "A short scoping conversation defines objectives, jurisdictions, and instructions. A written engagement letter follows, setting out scope, timelines, deliverables, and fees." },
    { q: "Are verification services available nationwide in Nigeria?", a: "Yes. Verification and retrieval are coordinated across Nigerian jurisdictions through established on-ground protocols, with structured reporting from the firm." },
    { q: "How are findings delivered?", a: "Every engagement concludes with a written report referencing sources, records retrieved, and observations. Where instructed, an advisory memo interprets implications." },
    { q: "Is client information kept confidential?", a: "Yes. Engagements are handled with disciplined confidentiality. Access is restricted to the engagement team and disclosure is controlled by written instruction." },
    { q: "Does JOPAD represent clients in court?", a: "The firm's focus is advisory, verification, and regulator engagement. Where litigation representation is required, the firm coordinates with instructed counsel." },
    { q: "Which categories are currently fully developed?", a: "Regulator Engagement & Investigations is currently fully developed. The remaining practice areas are actively being expanded and are available for scoping conversations on request." },
  ],
};
