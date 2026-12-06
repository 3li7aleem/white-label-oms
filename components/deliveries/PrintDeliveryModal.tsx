import React from 'react';
import { Delivery } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { useSettings } from '../../contexts/SettingsContext';
import DeliveryNoteTemplate from '../settings/DeliveryNoteTemplate';
import LetterheadPreviewShell from '../print/LetterheadPreviewShell';

interface PrintDeliveryNoteModalProps {
  delivery: Delivery;
  onClose: () => void;
}

const PrintDeliveryNoteModal: React.FC<PrintDeliveryNoteModalProps> = ({ delivery, onClose }) => {
  const { t, language } = useTranslation();
  const { settings } = useSettings();
  const isAr = language === 'ar';

  return (
    <LetterheadPreviewShell
      isOpen
      onClose={onClose}
      title={t('delivery.print_modal.title') || (isAr ? 'طباعة إشعار التسليم' : 'Print Delivery Note')}
      fileName={`delivery-note-${delivery.id}.pdf`}
      documentTitle={`DeliveryNote-${delivery.id}`}
      direction={isAr ? 'rtl' : 'ltr'}
      contentKey={`${delivery.id}-${delivery.status}`}
    >
      <DeliveryNoteTemplate delivery={delivery} settings={settings} bodyOnly />
    </LetterheadPreviewShell>
  );
};

export default PrintDeliveryNoteModal;
