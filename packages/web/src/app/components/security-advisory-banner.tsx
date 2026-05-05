import { t } from 'i18next';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import {
  healthQueries,
  useSecurityAdvisoryStore,
} from '@/features/platform-admin';
import { useIsPlatformAdmin } from '@/hooks/authorization-hooks';

const TOAST_ID = 'security-advisory';
const HEALTH_PAGE_PATH = '/platform/infrastructure/health';
const TOAST_DURATION_MS = 60_000;

const AdminBanner = () => {
  const { data: advisories } = healthQueries.useSecurityAdvisories();
  const navigate = useNavigate();
  const dismissedIds = useSecurityAdvisoryStore((s) => s.dismissedIds);
  const markDismissed = useSecurityAdvisoryStore((s) => s.markDismissed);
  const programmaticDismissRef = useRef(false);

  useEffect(() => {
    if (!advisories) return;
    const highOrCritical = advisories.advisories.filter(
      (a) => a.severity === 'high' || a.severity === 'critical',
    );
    if (
      highOrCritical.length === 0 ||
      highOrCritical.every((a) => dismissedIds.includes(a.id))
    ) {
      programmaticDismissRef.current = true;
      toast.dismiss(TOAST_ID);
      return;
    }

    const idsToMark = highOrCritical.map((a) => a.id);
    const handleOpen = () => {
      programmaticDismissRef.current = true;
      toast.dismiss(TOAST_ID);
      navigate(HEALTH_PAGE_PATH, { state: { tab: 'security' } });
    };

    programmaticDismissRef.current = false;
    toast.error(
      <span onClick={handleOpen} className="cursor-pointer">
        {t('Security issue affects this version')}
      </span>,
      {
        id: TOAST_ID,
        duration: TOAST_DURATION_MS,
        description: (
          <span onClick={handleOpen} className="cursor-pointer">
            {t(
              'Update v{version} to patch {count, plural, =1 {# issue} other {# issues}}',
              {
                count: highOrCritical.length,
                version: advisories.currentVersion,
              },
            )}
          </span>
        ),
        onDismiss: () => {
          if (programmaticDismissRef.current) {
            programmaticDismissRef.current = false;
            return;
          }
          markDismissed(idsToMark);
        },
        onAutoClose: () => {
          markDismissed(idsToMark);
        },
      },
    );
  }, [advisories, dismissedIds, markDismissed, navigate]);

  useEffect(() => {
    return () => {
      programmaticDismissRef.current = true;
      toast.dismiss(TOAST_ID);
    };
  }, []);

  return null;
};

const SecurityAdvisoryBanner = () => {
  const isPlatformAdmin = useIsPlatformAdmin();
  if (!isPlatformAdmin) return null;
  return <AdminBanner />;
};

export { SecurityAdvisoryBanner };
