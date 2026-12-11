/* eslint-disable @next/next/no-img-element */

type BrandLogoProps = {
  className?: string;
  /** Envolve o logo num bloco branco (use sobre fundos azuis/escuros). */
  onDark?: boolean;
};

/**
 * Logo oficial do Grupo Nacar (arquivo original, sem redesenho).
 * Regra da marca: sempre sobre fundo claro. Em fundo azul, usar onDark.
 */
export default function BrandLogo({ className = 'h-10', onDark = false }: BrandLogoProps) {
  const image = (
    <img
      src="/logo-grupo-nacar.png"
      alt="Grupo Nacar"
      width={968}
      height={258}
      className={`${className} w-auto select-none`}
      draggable={false}
    />
  );

  if (!onDark) return image;

  return <span className="inline-flex rounded-2xl bg-white px-4 py-3 shadow-sm">{image}</span>;
}
