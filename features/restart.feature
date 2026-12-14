Feature: Nothing gets lost on the phone
  Background:
    Given it is "2026-12-14 10:00"

  Scenario: The list is still there after a restart
    Given the action "Skriva rapport" due "2026-12-14"
    When the app is closed and opened again
    Then "Skriva rapport" is shown under "today" in Now

  Scenario: A full phone says so instead of pretending to save
    Given the phone has no room left
    When I write down "Skicka offerten"
    Then I am told that saving failed
