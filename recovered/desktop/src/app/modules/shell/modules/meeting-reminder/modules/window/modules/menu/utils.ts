import { MEETING_REMINDER_MENU_BACKDROP } from './consts';



const meetingReminderMenuBounds = (parent, workArea)=>{
    // Match the card's right inset (10px) and its menu inset (13px).
    const anchorX = parent.x + parent.width - 23 - MEETING_REMINDER_MENU_BACKDROP.width;
    const below = parent.y + 76 - (/* inlined export .MEETING_REMINDER_MENU_MARGIN */12);
    const above = parent.y + 8 - (/* inlined export .MEETING_REMINDER_MENU_HEIGHT */72) + (/* inlined export .MEETING_REMINDER_MENU_MARGIN */12);
    const bottom = workArea.y + workArea.height;
    let y = below;
    if (below + (/* inlined export .MEETING_REMINDER_MENU_HEIGHT */72) > bottom && above >= workArea.y) {
        y = above;
    }
    return {
        x: Math.round(Math.max(workArea.x, Math.min(anchorX - (/* inlined export .MEETING_REMINDER_MENU_MARGIN */12), workArea.x + workArea.width - (/* inlined export .MEETING_REMINDER_MENU_WIDTH */228)))),
        y: Math.round(Math.max(workArea.y, Math.min(y, bottom - (/* inlined export .MEETING_REMINDER_MENU_HEIGHT */72)))),
        width: (/* inlined export .MEETING_REMINDER_MENU_WIDTH */228),
        height: (/* inlined export .MEETING_REMINDER_MENU_HEIGHT */72)
    };
};

;

export { meetingReminderMenuBounds };
