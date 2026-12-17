import Link from "next/link";
import type { OrgChart, OrgTreeNode } from "@/lib/orgChart";
import type { PengurusMember } from "@/lib/pengurus";

/**
 * Bagan organisasi dari data pengurus (bukan gambar statis).
 * Garis penghubung digambar oleh CSS `.org-chart` di globals.css; komponen ini
 * hanya menyusun struktur `ul > li` bersarang yang dibutuhkan aturan tersebut.
 */

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function Avatar({
  member,
  tone,
  size = "h-14 w-14",
}: {
  member: PengurusMember;
  tone: "root" | "plain";
  size?: string;
}) {
  const ring = tone === "root" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500";
  return (
    <span className={`${size} shrink-0 overflow-hidden rounded-full ${ring} flex items-center justify-center`}>
      {member.photo ? (
        // Foto dekoratif: nama sudah tertulis di sebelahnya, jadi alt dikosongkan
        // agar pembaca layar tidak mengulang nama yang sama.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={member.photo}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span className="text-sm font-bold" aria-hidden="true">
          {initials(member.name)}
        </span>
      )}
    </span>
  );
}

function NodeCard({ node }: { node: OrgTreeNode }) {
  const { member, level } = node;
  const isRoot = level === 0;

  const cardClass = [
    "flex w-[164px] flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-center transition-all sm:w-[184px]",
    isRoot
      ? "border-transparent bg-[linear-gradient(135deg,#0A2540_0%,#0284C7_100%)] text-white shadow-[0_18px_34px_-24px_rgba(10,37,64,0.85)]"
      : level === 1
        ? "border-[#0284C7]/35 bg-white shadow-sm"
        : "border-slate-200 bg-white shadow-sm",
    member.profileId != null ? "hover:-translate-y-0.5 hover:shadow-md" : "",
  ].join(" ");

  const content = (
    <>
      <Avatar member={member} tone={isRoot ? "root" : "plain"} />
      <span className="min-w-0">
        <span
          className={`block text-[13px] font-bold leading-snug ${isRoot ? "text-white" : "text-slate-900"}`}
        >
          {member.name}
        </span>
        <span
          className={`mt-0.5 block text-[11px] font-semibold leading-snug ${
            isRoot ? "text-cyan-100" : "text-[#026FA8]"
          }`}
        >
          {member.position}
        </span>
      </span>
    </>
  );

  return member.profileId != null ? (
    <Link href={`/team/${member.profileId}`} className={cardClass} aria-label={`Profil ${member.name}`}>
      {content}
    </Link>
  ) : (
    <div className={cardClass}>{content}</div>
  );
}

function AdvisorCard({ member }: { member: PengurusMember }) {
  const content = (
    <>
      <Avatar member={member} tone="plain" size="h-10 w-10" />
      <span className="min-w-0 text-left">
        <span className="block truncate text-[13px] font-bold text-slate-800">{member.name}</span>
        <span className="block text-[11px] font-semibold leading-snug text-[#026FA8]">{member.position}</span>
      </span>
    </>
  );

  const cardClass =
    "flex w-[220px] items-center gap-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 px-3 py-2.5";

  return member.profileId != null ? (
    <Link href={`/team/${member.profileId}`} className={`${cardClass} hover:border-[#0284C7]/50`} aria-label={`Profil ${member.name}`}>
      {content}
    </Link>
  ) : (
    <div className={cardClass}>{content}</div>
  );
}

function Branch({ nodes }: { nodes: OrgTreeNode[] }) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={`${node.member.source}-${node.member.id}`}>
          <NodeCard node={node} />
          {node.children.length > 0 && <Branch nodes={node.children} />}
        </li>
      ))}
    </ul>
  );
}

export default function OrganisasiChart({ chart }: { chart: OrgChart }) {
  if (chart.memberCount === 0 && chart.advisors.length === 0) return null;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-4 py-8">
      <div className="overflow-x-auto">
        <div className="org-chart mx-auto w-max min-w-full px-2">
          {chart.advisors.length > 0 && (
            <div className="flex flex-col items-center">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Penasehat / Pembina
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {chart.advisors.map((member) => (
                  <AdvisorCard key={`${member.source}-${member.id}`} member={member} />
                ))}
              </div>
              {chart.memberCount > 0 && (
                <span className="mt-3 h-8 border-l-2 border-dashed border-slate-300" aria-hidden="true" />
              )}
            </div>
          )}

          {chart.roots.length > 0 && <Branch nodes={chart.roots} />}
        </div>
      </div>

      <p className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-6 rounded bg-slate-400" aria-hidden="true" /> Garis komando
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-6 rounded border-t-2 border-dashed border-slate-400" aria-hidden="true" /> Penasehat
        </span>
        <span className="text-slate-400">Bagan dibuat otomatis dari jabatan pengurus aktif.</span>
      </p>
    </div>
  );
}
