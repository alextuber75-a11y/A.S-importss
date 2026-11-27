import { PublicStorefrontDoc } from '../types/erp';
import { buildWhatsAppSupportUrl } from '../utils/formatters';

export function WhatsAppFloat({
  storefront,
  isPreview = false,
}: {
  storefront: PublicStorefrontDoc;
  isPreview?: boolean;
}) {
  const { contacts, texts } = storefront;
  if (!contacts.whatsappActive || !contacts.whatsappNumber?.trim()) {
    return null;
  }

  const supportUrl = buildWhatsAppSupportUrl({
    storeName: texts.commercialName,
    whatsappNumber: contacts.whatsappNumber,
    defaultMessage: contacts.whatsappDefaultMessage,
  });

  if (isPreview) return null;

  return (
    <a
      href={supportUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Tirar dúvidas pelo WhatsApp ${contacts.whatsappDisplay}`}
      title={`Fale com a ${texts.commercialName} no WhatsApp`}
      className="fixed bottom-4 right-4 z-30 flex h-13 w-13 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-lg shadow-[#132B45]/25 transition-transform duration-150 hover:scale-105 hover:bg-[#15803D] sm:bottom-6 sm:right-6"
    >
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.016-1.297-4.984-4.344-5.141-4.547-.141-.203-1.234-1.641-1.234-3.125s.781-2.219 1.063-2.516c.266-.297.594-.375.797-.375.203 0 .406.016.578.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.141-.313.297-.141.594.172.297.781 1.281 1.672 2.078 1.156 1.031 2.125 1.344 2.422 1.5.297.141.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.719.813 2.016.953.297.156.484.219.563.344.078.125.078.734-.172 1.438z" />
      </svg>
    </a>
  );
}
