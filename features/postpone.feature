Feature: Postponing something late
  A late list that is a chore to clean up is soon ignored.

  Background:
    Given it is "2026-12-14 10:00"
    And the action "Skicka offerten" due "2026-12-11"

  Scenario: Postponed until tomorrow
    When I postpone "Skicka offerten" to "tomorrow"
    Then "Skicka offerten" is not in Now
    And "Skicka offerten" is shown under "tomorrow" in Later

  Scenario: Postponed until Monday
    When I postpone "Skicka offerten" to "nextweek"
    Then "Skicka offerten" is shown under "nextweek" in Later

  Scenario: A mistaken tap can be undone
    When I postpone "Skicka offerten" to "tomorrow"
    And I undo
    Then "Skicka offerten" is shown under "overdue" in Now
