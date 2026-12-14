Feature: Now shows everything that needs attention
  Opening the app should be enough to know what to do, without remembering anything.

  Background:
    Given it is "2026-12-14 10:00"

  Scenario Outline: Where an action shows up
    Given the action "Skriva rapport" due "<due>"
    Then "Skriva rapport" is shown under "<group>" in <view>

    Examples:
      | due        | group    | view  |
      | 2026-12-11 | overdue  | Now   |
      | 2026-12-14 | today    | Now   |
      |            | undated  | Now   |
      | 2026-12-15 | tomorrow | Later |
      | 2026-12-18 | week     | Later |
      | 2026-12-21 | nextweek | Later |
      | 2026-12-28 | beyond   | Later |

  Scenario: The day changes at midnight on the phone, not in UTC
    Given the action "Skriva rapport" due "2026-12-15"
    When it is "2026-12-15 00:10"
    Then "Skriva rapport" is shown under "today" in Now

  Scenario: Important first, then the one that has waited longest
    Given the action "Ny" due "2026-12-12"
    And the action "Gammal" due "2026-12-01"
    And the important action "Viktig" due "2026-12-13"
    Then the order under "overdue" is "Viktig, Gammal, Ny"

  Scenario: Work and private can be looked at separately
    Given the action "Budget" due "2026-12-14"
    And the private action "Köpa julklapp" due "2026-12-14"
    When I only look at "privat"
    Then the order under "today" is "Köpa julklapp"

  Scenario: Next week is always the coming Monday
    Then the quick date "nextweek" is "2026-12-21"
    When it is "2026-12-20 23:30"
    Then the quick date "nextweek" is "2026-12-21"
