import { Tabs } from 'radix-ui';
import { Sheet } from '@/components/ui/primitives';
import type { JournalPreferences } from '@/types/journal';
import { InkSettings, PaperSettings } from './PaperSettings';
import { CoverSelector, InteriorSelector } from './ThemeSelector';
import { TypographySettings } from './TypographySettings';

/** A drawer beside the book. The book stays in view and changes as you choose. */
export function CustomisationStudio({ open, onClose, preferences, onChange, failed }: { open: boolean; onClose: () => void; preferences: JournalPreferences; onChange: (patch: Partial<JournalPreferences>) => void; failed: boolean }) {
  const props = { preferences, onChange };
  return (
    <Sheet open={open} onClose={onClose} title="Customise" description="Change the cover, paper, type and ink" className="studio" modal={false}>
      <Tabs.Root defaultValue="paper" className="studio-tabs">
        <Tabs.List className="studio-tablist" aria-label="Customise">
          {['cover', 'paper', 'type', 'ink'].map((t) => <Tabs.Trigger key={t} value={t}>{t[0]!.toUpperCase() + t.slice(1)}</Tabs.Trigger>)}
        </Tabs.List>
        <div className="studio-scroll">
          <Tabs.Content value="cover"><CoverSelector {...props} /></Tabs.Content>
          <Tabs.Content value="paper"><InteriorSelector {...props} /><PaperSettings {...props} /></Tabs.Content>
          <Tabs.Content value="type"><TypographySettings {...props} /></Tabs.Content>
          <Tabs.Content value="ink"><InkSettings {...props} /></Tabs.Content>
          {failed && <p className="form-error" role="alert">These choices haven’t been saved yet. The journal will keep trying.</p>}
        </div>
      </Tabs.Root>
    </Sheet>
  );
}
