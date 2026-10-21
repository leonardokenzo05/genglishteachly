import {
  getContractParties,
  getContractSigners,
  parseContractBody,
  type ContractFields,
} from "@/lib/contracts";

// HTML mirror of the PDF layout, used to check a contract before saving it.
export function ContractPreview({
  title,
  body,
  fields,
}: {
  title: string;
  body: string;
  fields: ContractFields;
}) {
  const blocks = parseContractBody(body);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-white text-[13px] leading-relaxed text-[#1e5b4f] shadow-sm">
      <div className="bg-[#1b2259] px-6 py-5 text-lg font-bold uppercase leading-tight text-white">
        {title}
      </div>
      <div className="space-y-1 py-5">
        {blocks.map((block, index) => {
          switch (block.type) {
            case "heading":
              return (
                <h3 key={index} className="px-6 pt-2 font-bold">
                  {block.text}
                </h3>
              );
            case "paragraph":
              return (
                <p key={index} className="px-6">
                  {block.text}
                </p>
              );
            case "bullet":
              return (
                <p key={index} className="flex gap-2 px-6">
                  <span aria-hidden>•</span>
                  <span>{block.text}</span>
                </p>
              );
            case "spacer":
              return <div key={index} className="h-2" />;
            case "parties":
              return (
                <div key={index} className="space-y-3 bg-[#eef3fd] px-6 py-4 text-xs">
                  {getContractParties(fields).map((party, partyIndex) => (
                    <dl key={partyIndex} className="space-y-0.5">
                      {party.rows.map(([label, value]) => (
                        <div key={label} className="flex gap-1">
                          <dt className="font-bold">{label}:</dt>
                          <dd>{value || "-"}</dd>
                        </div>
                      ))}
                    </dl>
                  ))}
                </div>
              );
            case "signatures":
              return (
                <div key={index} className="space-y-8 px-6 pt-2">
                  <p>{fields.data_contrato || "____ de ______________ de 20____"}</p>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-10 text-center text-xs">
                    {getContractSigners(fields).map((signer, signerIndex, signers) => (
                      <div
                        key={signer.role}
                        className={
                          signerIndex === signers.length - 1 &&
                          signers.length % 2 === 1 &&
                          signerIndex > 0
                            ? "col-span-2 mx-auto w-1/2"
                            : undefined
                        }
                      >
                        <div className="border-t border-[#1e5b4f] pt-1 font-bold">
                          {signer.role}
                        </div>
                        <div className="uppercase">{signer.name || "-"}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
          }
        })}
      </div>
      <div className="h-3 bg-[#5a1a1a]" />
    </div>
  );
}
