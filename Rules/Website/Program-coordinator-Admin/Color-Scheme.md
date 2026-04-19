# Program Coordinator Admin Color Scheme (SMS-Inspired)

This scheme is based on authenticated UI colors extracted from:
- https://sms.pampangastateu.edu.ph/

Sampling context:
- Logged-in dashboard shell and quick-action tiles
- Header/sidebar/content plus common button/status colors

## 1. Extracted Base Colors

Core shell colors observed:
- Header maroon: #701D0B
- Sidebar charcoal: #28303B
- Main page background: #F1F3FA
- Primary text: #333333
- Surface white: #FFFFFF
- Border neutral: #E5E7EB

Common accents observed:
- Teal: #32C5D2
- Blue-hoki: #67809F
- Purple: #8E44AD
- Red: #D91E18
- Saffron warning: #F4D03F
- Utility blue: #3598DC

## 2. Program Coordinator Theme Intent

Program Coordinator Admin should feel:
1. Operational and responsive
2. Department-focused with clear queue management
3. Balanced between compliance signals and daily workflow speed

Design approach:
- Keep same institutional shell as system default
- Use teal/blue as operational action language
- Reserve maroon for structural identity, not frequent button overuse

## 3. Program Coordinator Semantic Tokens

- --pc-bg-page: #F1F3FA
- --pc-bg-surface: #FFFFFF
- --pc-bg-soft: #EEF1F5

- --pc-text-primary: #333333
- --pc-text-secondary: #606C7D
- --pc-text-on-dark: #FFFFFF

- --pc-shell-header: #701D0B
- --pc-shell-sidebar: #28303B
- --pc-shell-sidebar-active: #556B86

- --pc-primary: #2A7AB6
- --pc-primary-hover: #2F7FB8
- --pc-primary-soft: #DEEDF7

- --pc-accent: #32C5D2
- --pc-accent-hover: #27A6B2
- --pc-accent-soft: #DDF5F7

- --pc-border: #E5E7EB
- --pc-divider: #DDE3EA
- --pc-focus-ring: #32C5D2

Status tokens:
- --pc-success: #1BBC9B
- --pc-warning: #F4D03F
- --pc-danger: #D91E18
- --pc-info: #67809F
- --pc-analytics: #8E44AD

## 4. Accessibility Pairing Rules

Use these safe pairings:
1. White text on maroon #701D0B
2. White text on sidebar #28303B
3. White text on primary #2A7AB6
4. Dark text #333333 on teal #32C5D2
5. Dark text #333333 on warning #F4D03F

Important caution from source colors:
- White on #32C5D2 is not strong for normal text.
- Use dark text on teal cards/chips/buttons.

## 5. Component Mapping (Program Coordinator)

Top header:
- Background: #701D0B
- Text/icons: #FFFFFF

Sidebar:
- Background: #28303B
- Active background: #556B86
- Active text: #FFFFFF

Primary actions (Approve, Validate, Submit):
- Background: #2A7AB6
- Hover: #2F7FB8
- Text: #FFFFFF

Secondary operational actions:
- Background: #32C5D2
- Text: #333333

Queue/status cards:
- New/Pending: #67809F with white text
- Compliance/Done: #1BBC9B with dark text
- Escalated: #D91E18 with white text
- Needs attention: #F4D03F with dark text

Data blocks:
- Card background: #FFFFFF
- Table grid: #E5E7EB
- Alt row background: #F8FAFD

## 6. CSS Variables (Ready)

```css
:root {
  --pc-bg-page: #f1f3fa;
  --pc-bg-surface: #ffffff;
  --pc-bg-soft: #eef1f5;

  --pc-text-primary: #333333;
  --pc-text-secondary: #606c7d;
  --pc-text-on-dark: #ffffff;

  --pc-shell-header: #701d0b;
  --pc-shell-sidebar: #28303b;
  --pc-shell-sidebar-active: #556b86;

  --pc-primary: #2a7ab6;
  --pc-primary-hover: #2f7fb8;
  --pc-primary-soft: #deedf7;

  --pc-accent: #32c5d2;
  --pc-accent-hover: #27a6b2;
  --pc-accent-soft: #ddf5f7;

  --pc-border: #e5e7eb;
  --pc-divider: #dde3ea;
  --pc-focus-ring: #32c5d2;

  --pc-success: #1bbc9b;
  --pc-warning: #f4d03f;
  --pc-danger: #d91e18;
  --pc-info: #67809f;
  --pc-analytics: #8e44ad;
}
```

## 7. Quick Usage Guidance

1. Keep maroon and charcoal as structural identity colors.
2. Use blue as default action color for coordinator workflows.
3. Use teal for secondary actions and informative highlights with dark text.
4. Keep warning/error colors reserved for true status states.
5. Avoid overusing saturated tile colors in long tabular views.
