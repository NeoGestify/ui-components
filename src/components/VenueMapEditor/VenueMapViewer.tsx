import { forwardRef } from 'react';
import { VenueMapEditor } from './VenueMapEditor';
import type { VenueMapHandle, VenueMapViewerProps } from './types';

/** El editor en modo visor (`fixed`). Con `ref` expone `VenueMapHandle`. */
export const VenueMapViewer = forwardRef<VenueMapHandle, VenueMapViewerProps>(
  function VenueMapViewer({ elementStatus, onElementClick, ...rest }, ref) {
    return (
      <VenueMapEditor
        {...rest}
        ref={ref}
        fixed={true}
        elementStatus={elementStatus}
        onElementClick={onElementClick}
      />
    );
  },
);
