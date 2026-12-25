import React from 'react';

// Web and Android keep their existing dock.
export default function TabShell({renderContent,dock}){
 return <>{renderContent()}{dock}</>;
}
