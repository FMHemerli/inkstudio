import React from 'react';
import { useI18n } from '../../i18n';
import { useWorkspaceStore, workspaceStoreActions } from '../../stores';
import { DOCK_PANEL_META, DockPanelId } from '../../types/workspace';
import { CustomizeMenu, LookEditor, MenuAnchor } from './CustomizeMenu';

/** Gives the name shown for a panel: the user's own, or the usual one. */
export function usePanelName(): (panelId: DockPanelId, isShort?: boolean) => string {
  const { td } = useI18n();
  const looks = useWorkspaceStore((s) => s.panelLooks);
  return (panelId, isShort = false) => {
    const meta = DOCK_PANEL_META[panelId];
    return (
      looks[panelId]?.label ?? (isShort ? td(meta.shortTitle, 'panelShort') : td(meta.title))
    );
  };
}

/** Name, icon, and icon color of a panel's tab. */
export const PanelLookMenu: React.FC<{
  panelId: DockPanelId;
  anchor: MenuAnchor;
  onClose: () => void;
}> = ({ panelId, anchor, onClose }) => {
  const { t, td } = useI18n();
  const look = useWorkspaceStore((s) => s.panelLooks[panelId]);
  return (
    <CustomizeMenu
      anchor={anchor}
      label={t('Name and Icon...')}
      testId="panel-look-menu"
      onClose={onClose}
      onReset={
        look &&
        (() =>
          workspaceStoreActions.setPanelLook(panelId, {
            label: undefined,
            icon: undefined,
            tint: undefined,
          }))
      }
    >
      <LookEditor
        look={look}
        defaultLabel={td(DOCK_PANEL_META[panelId].title)}
        onChange={(patch) => workspaceStoreActions.setPanelLook(panelId, patch)}
      />
    </CustomizeMenu>
  );
};
