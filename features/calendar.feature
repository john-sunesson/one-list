Feature: Reminder through the phone's calendar
  A web app cannot ring when it is closed. The calendar can.

  Background:
    Given it is "2026-12-14 10:20"

  Scenario: A calendar entry with an alarm
    Given the action "Ring Bo, sen Eva" due "2026-12-16"
    When I put "Ring Bo, sen Eva" in the calendar at "09:00"
    Then the calendar entry starts "20261216T090000" in the phone's own time
    And it rings at the start
    And its title is "Ring Bo\, sen Eva"

  Scenario Outline: A sensible time is suggested
    Given the action "Ring Bo" due "<due>"
    Then the suggested reminder for "Ring Bo" is "<when>"

    Examples:
      | due        | when             |
      | 2026-12-16 | 2026-12-16 09:00 |
      | 2026-12-14 | 2026-12-14 11:00 |
      | 2026-12-01 | 2026-12-14 11:00 |
      |            | 2026-12-15 09:00 |
