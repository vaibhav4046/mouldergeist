// Required on every result screen and report. Text is fixed by .kiro/steering/legal-tone.md.
export function Banner() {
  return (
    <aside role="note" className="border-l-4 border-amber-600 bg-amber-50 p-4 text-sm text-neutral-900">
      <strong>This is a model, not an inspection.</strong> Mouldergeist estimates mould risk from public
      weather and building data and the assumptions shown. It cannot see inside a home. It is information,
      not legal or professional advice. For help, contact Shelter, Citizens Advice or your council&apos;s
      environmental health team.
    </aside>
  );
}
